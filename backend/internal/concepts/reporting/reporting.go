// Package reporting mengelola laporan penipuan dan file buktinya.
package reporting

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/reporting/db"
	"trustguard/backend/internal/platform"
)

const MaxEvidenceBytes = 3 << 20

var Statuses = []string{"PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED", "CLOSED"}

type Report = db.Report

type Service struct {
	q   *db.Queries
	dir string
}

func New(pool *pgxpool.Pool, uploadDir string) *Service { return &Service{db.New(pool), uploadDir} }

// Detect mengenali tipe file dari isinya, bukan dari nama atau header klien.
func Detect(b []byte) (mime, ext string) {
	switch {
	case bytes.HasPrefix(b, []byte("\x89PNG\r\n\x1a\n")):
		return "image/png", "png"
	case bytes.HasPrefix(b, []byte("\xff\xd8\xff")):
		return "image/jpeg", "jpg"
	case bytes.HasPrefix(b, []byte("%PDF-")):
		return "application/pdf", "pdf"
	}
	return "", ""
}

var unsafeName = regexp.MustCompile(`[^\w.\- ]+`)

func cleanName(name string) string {
	name = name[strings.LastIndexAny(name, `/\`)+1:]
	name = unsafeName.ReplaceAllString(name, "_")
	if len(name) > 100 {
		name = name[:100]
	}
	if name == "" {
		return "bukti"
	}
	return name
}

type Draft struct {
	UserID, CategoryID, Title, Description, IncidentDate string
	FileName                                             string
	File                                                 []byte
	XP                                                   int
}

// Submit requires: judul, deskripsi, tanggal tidak di masa depan, dan bukti (bila ada) PNG/JPG/PDF maksimal 3 MB.
func (s *Service) Submit(ctx context.Context, n Draft) (Report, error) {
	n.Title, n.Description = strings.TrimSpace(n.Title), strings.TrimSpace(n.Description)
	c := platform.Check{}
	c.Length("title", n.Title, 5, 150)
	c.Length("description", n.Description, 20, 4000)
	date, err := time.Parse("2006-01-02", n.IncidentDate)
	c.Require(err == nil, "incidentDate", "Format tanggal harus YYYY-MM-DD")
	c.Require(err != nil || !date.After(time.Now().Add(24*time.Hour)), "incidentDate", "Tanggal kejadian tidak boleh di masa depan")
	mime, ext := Detect(n.File)
	if len(n.File) > 0 {
		c.Require(len(n.File) <= MaxEvidenceBytes, "evidence", "Ukuran file maksimal 3 MB")
		c.Require(mime != "", "evidence", "Gunakan file PNG, JPG, atau PDF")
	}
	if err := c.Err(); err != nil {
		return Report{}, err
	}
	p := db.CreateParams{ID: platform.NewID(), UserID: n.UserID, CategoryID: n.CategoryID, Title: n.Title, Description: n.Description, IncidentDate: date, XpAwarded: int32(n.XP)}
	full := ""
	if len(n.File) > 0 {
		rel := platform.NewID() + "." + ext
		if err := os.MkdirAll(s.dir, 0o750); err != nil {
			return Report{}, err
		}
		full = filepath.Join(s.dir, rel)
		if err := os.WriteFile(full, n.File, 0o640); err != nil {
			return Report{}, err
		}
		name, size := cleanName(n.FileName), int32(len(n.File))
		p.EvidencePath, p.EvidenceName, p.EvidenceMime, p.EvidenceSize = &rel, &name, &mime, &size
	}
	r, err := s.q.Create(ctx, p)
	if err != nil && full != "" {
		_ = os.Remove(full)
	}
	return r, platform.DB(err, "Laporan")
}

func (s *Service) Get(ctx context.Context, id string) (Report, error) {
	r, err := s.q.Get(ctx, id)
	return r, platform.DB(err, "Laporan")
}

// Evidence requires: laporan punya bukti.
func (s *Service) Evidence(r Report) ([]byte, error) {
	if r.EvidencePath == nil {
		return nil, platform.NotFound("Bukti")
	}
	b, err := os.ReadFile(filepath.Join(s.dir, filepath.Base(*r.EvidencePath)))
	if err != nil {
		return nil, platform.NotFound("Bukti")
	}
	return b, nil
}

type Filter struct {
	Owner, Status, Category, Q string
	MatchUsers                 []string
	ByStatus                   bool
	Page                       platform.Page
}

func (s *Service) List(ctx context.Context, f Filter) ([]Report, int64, error) {
	if f.MatchUsers == nil {
		f.MatchUsers = []string{}
	}
	owner, status, category, like := platform.Optional(f.Owner), platform.Optional(f.Status), platform.Optional(f.Category), platform.Like(f.Q)
	items, err := s.q.List(ctx, db.ListParams{Owner: owner, Status: status, Category: category, Q: like, MatchUsers: f.MatchUsers, ByStatus: f.ByStatus, Lim: f.Page.Limit(), Off: f.Page.Offset()})
	if err != nil {
		return nil, 0, err
	}
	total, err := s.q.Count(ctx, db.CountParams{Owner: owner, Status: status, Category: category, Q: like, MatchUsers: f.MatchUsers})
	return items, total, err
}

// Review requires: status dikenal dan catatan maksimal 2000 karakter.
func (s *Service) Review(ctx context.Context, adminID, id, status string, note *string) (before Report, err error) {
	c := platform.Check{}
	c.Require(slices.Contains(Statuses, status), "status", "Status tidak dikenal")
	if note != nil {
		c.Length("adminNote", *note, 0, 2000)
	}
	if err = c.Err(); err != nil {
		return
	}
	if before, err = s.Get(ctx, id); err != nil {
		return
	}
	if note == nil {
		note = before.AdminNote
	}
	return before, s.q.Review(ctx, db.ReviewParams{ID: id, Status: status, AdminNote: note, ReviewedByID: &adminID})
}

func (s *Service) XPSince(ctx context.Context, userID string, since time.Time) (int64, error) {
	return s.q.CountXPSince(ctx, db.CountXPSinceParams{UserID: userID, CreatedAt: since})
}

func (s *Service) CountByStatus(ctx context.Context) (map[string]int64, error) {
	rows, err := s.q.CountByStatus(ctx)
	out := map[string]int64{}
	for _, r := range rows {
		out[r.Status] = r.Total
	}
	return out, err
}

func (s *Service) CountByCategory(ctx context.Context) (map[string]int64, error) {
	rows, err := s.q.CountByCategory(ctx)
	out := map[string]int64{}
	for _, r := range rows {
		out[r.CategoryID] = r.Total
	}
	return out, err
}

func (s *Service) CountByUsers(ctx context.Context, ids []string) (map[string]int64, error) {
	rows, err := s.q.CountByUsers(ctx, ids)
	out := map[string]int64{}
	for _, r := range rows {
		out[r.UserID] = r.Total
	}
	return out, err
}

func (s *Service) CreatedSince(ctx context.Context, since time.Time) ([]time.Time, error) {
	return s.q.CreatedSince(ctx, since)
}
