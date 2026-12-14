// Package accounts mengelola akun, password, role, dan status.
package accounts

import (
	"context"
	"errors"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"trustguard/backend/internal/concepts/accounts/db"
	"trustguard/backend/internal/platform"
)

const (
	RoleUser  = "USER"
	RoleAdmin = "ADMIN"
	Active    = "ACTIVE"
	Suspended = "SUSPENDED"
	cost      = 12
)

type User = db.User

type Service struct{ q *db.Queries }

func New(pool *pgxpool.Pool) *Service { return &Service{db.New(pool)} }

var (
	emailRe = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)
	letter  = regexp.MustCompile(`[A-Za-z]`)
	digit   = regexp.MustCompile(`\d`)
	// Hash tiruan agar waktu respons login tidak membocorkan email terdaftar.
	dummy, _ = bcrypt.GenerateFromPassword([]byte("dummy-password-1"), cost)
)

func normalizeEmail(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

func checkPassword(c platform.Check, field, p string) {
	c.Require(len(p) >= 8 && len(p) <= 72, field, "Password harus 8-72 karakter")
	c.Require(letter.MatchString(p), field, "Password harus memuat huruf")
	c.Require(digit.MatchString(p), field, "Password harus memuat angka")
}

// Register requires: nama, email, dan password valid serta email belum dipakai.
func (s *Service) Register(ctx context.Context, name, email, password, confirm, role string) (User, error) {
	name, email = strings.TrimSpace(name), normalizeEmail(email)
	c := platform.Check{}
	c.Length("name", name, 2, 80)
	c.Require(emailRe.MatchString(email) && len(email) <= 191, "email", "Format email tidak valid")
	checkPassword(c, "password", password)
	c.Require(password == confirm, "confirmPassword", "Konfirmasi password tidak sama")
	if err := c.Err(); err != nil {
		return User{}, err
	}
	if _, err := s.q.GetByEmail(ctx, email); err == nil {
		e := platform.Fail(409, "EMAIL_TAKEN", "Email sudah terdaftar. Silakan login atau gunakan email lain.")
		e.Fields = map[string][]string{"email": {"Email sudah terdaftar"}}
		return User{}, e
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return User{}, err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), cost)
	if err != nil {
		return User{}, err
	}
	u, err := s.q.Create(ctx, db.CreateParams{ID: platform.NewID(), Name: name, Email: email, PasswordHash: string(hash), Role: role})
	return u, platform.DB(err, "Pengguna")
}

// Authenticate requires: password cocok dan akun aktif.
func (s *Service) Authenticate(ctx context.Context, email, password string) (User, error) {
	u, err := s.q.GetByEmail(ctx, normalizeEmail(email))
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return User{}, err
	}
	hash := []byte(u.PasswordHash)
	if err != nil {
		hash = dummy
	}
	if bcrypt.CompareHashAndPassword(hash, []byte(password)) != nil || err != nil || u.Status != Active {
		return User{}, platform.Fail(401, "INVALID_CREDENTIALS", "Email atau password salah, atau akun tidak aktif.")
	}
	return u, nil
}

func (s *Service) Get(ctx context.Context, id string) (User, error) {
	u, err := s.q.Get(ctx, id)
	return u, platform.DB(err, "Pengguna")
}

// UpdateProfile requires: minimal satu perubahan.
func (s *Service) UpdateProfile(ctx context.Context, id string, name *string, autoSave *bool) (User, error) {
	c := platform.Check{}
	c.Require(name != nil || autoSave != nil, "name", "Tidak ada perubahan yang dikirim")
	if name != nil {
		trimmed := strings.TrimSpace(*name)
		name = &trimmed
		c.Length("name", trimmed, 2, 80)
	}
	if err := c.Err(); err != nil {
		return User{}, err
	}
	u, err := s.q.UpdateProfile(ctx, db.UpdateProfileParams{ID: id, Name: name, AutoSaveScans: autoSave})
	return u, platform.DB(err, "Pengguna")
}

// ChangePassword requires: password lama benar dan password baru valid serta berbeda.
func (s *Service) ChangePassword(ctx context.Context, id, current, next, confirm string) error {
	c := platform.Check{}
	checkPassword(c, "newPassword", next)
	c.Require(next == confirm, "confirmPassword", "Konfirmasi password tidak sama")
	c.Require(next != current, "newPassword", "Password baru harus berbeda dari password lama")
	if err := c.Err(); err != nil {
		return err
	}
	u, err := s.Get(ctx, id)
	if err != nil {
		return err
	}
	if bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(current)) != nil {
		e := platform.Fail(422, "WRONG_PASSWORD", "Password saat ini salah.")
		e.Fields = map[string][]string{"currentPassword": {"Password saat ini salah"}}
		return e
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(next), cost)
	if err != nil {
		return err
	}
	return s.q.SetPassword(ctx, db.SetPasswordParams{ID: id, PasswordHash: string(hash)})
}

// SetAccess requires: admin tidak mengubah akunnya sendiri dan nilai role/status dikenal.
func (s *Service) SetAccess(ctx context.Context, actorID, id string, role, status *string) (before, after User, err error) {
	if actorID == id {
		return before, after, platform.Fail(400, "SELF_MODIFICATION", "Anda tidak dapat mengubah role atau status akun Anda sendiri.")
	}
	c := platform.Check{}
	c.Require(role != nil || status != nil, "role", "Tidak ada perubahan yang dikirim")
	c.Require(role == nil || *role == RoleUser || *role == RoleAdmin, "role", "Role tidak dikenal")
	c.Require(status == nil || *status == Active || *status == Suspended, "status", "Status tidak dikenal")
	if err = c.Err(); err != nil {
		return
	}
	if before, err = s.Get(ctx, id); err != nil {
		return
	}
	after, err = s.q.UpdateAccess(ctx, db.UpdateAccessParams{ID: id, Role: role, Status: status})
	return before, after, platform.DB(err, "Pengguna")
}

func (s *Service) List(ctx context.Context, q, role, status string, p platform.Page) ([]User, int64, error) {
	like, r, st := platform.Like(q), platform.Optional(role), platform.Optional(status)
	items, err := s.q.List(ctx, db.ListParams{Q: like, Role: r, Status: st, Lim: p.Limit(), Off: p.Offset()})
	if err != nil {
		return nil, 0, err
	}
	total, err := s.q.Count(ctx, db.CountParams{Q: like, Role: r, Status: st})
	return items, total, err
}

// CreatedSince mengembalikan waktu pendaftaran sejak batas tertentu.
func (s *Service) CreatedSince(ctx context.Context, since time.Time) ([]time.Time, error) {
	return s.q.CreatedSince(ctx, since)
}

func (s *Service) Total(ctx context.Context, role, status string) (int64, error) {
	return s.q.Count(ctx, db.CountParams{Role: platform.Optional(role), Status: platform.Optional(status)})
}

// SearchIDs mengembalikan ID pengguna yang nama atau emailnya cocok.
func (s *Service) SearchIDs(ctx context.Context, q string) ([]string, error) {
	like := platform.Like(q)
	if like == nil {
		return []string{}, nil
	}
	return s.q.SearchIDs(ctx, *like)
}

func (s *Service) ByIDs(ctx context.Context, ids []string) (map[string]User, error) {
	rows, err := s.q.ByIDs(ctx, ids)
	out := map[string]User{}
	for _, u := range rows {
		out[u.ID] = u
	}
	return out, err
}
