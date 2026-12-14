package scanning

import (
	"context"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/scanning/db"
	"trustguard/backend/internal/platform"
)

var (
	Levels     = []string{RiskLow, RiskMedium, RiskHigh}
	Categories = []string{"URGENCY", "FINANCIAL_REQUEST", "CREDENTIAL_THEFT", "OTP_REQUEST", "SUSPICIOUS_LINK", "IMPERSONATION", "PRIZE_GIVEAWAY", "SUSPICIOUS_EMPLOYMENT"}
)

type (
	RuleRow   = db.DetectionRule
	Scan      = db.Scan
	Indicator = db.ScanIndicator
)

type Service struct {
	pool *pgxpool.Pool
	q    *db.Queries
}

func New(pool *pgxpool.Pool) *Service { return &Service{pool, db.New(pool)} }

type RuleInput struct {
	Name        string `json:"name"`
	Category    string `json:"category"`
	Type        string `json:"type"`
	Pattern     string `json:"pattern"`
	Severity    string `json:"severity"`
	Weight      int    `json:"weight"`
	Explanation string `json:"explanation"`
	IsActive    *bool  `json:"isActive"`
}

// CheckRule memeriksa syarat sebuah aturan deteksi.
func CheckRule(in *RuleInput) error {
	in.Name, in.Explanation, in.Pattern = strings.TrimSpace(in.Name), strings.TrimSpace(in.Explanation), strings.TrimSpace(in.Pattern)
	c := platform.Check{}
	c.Length("name", in.Name, 3, 120)
	c.Length("explanation", in.Explanation, 5, 500)
	c.Require(slices.Contains(Categories, in.Category), "category", "Kategori indikator tidak dikenal")
	c.Require(slices.Contains(Levels, in.Severity), "severity", "Tingkat tidak dikenal")
	c.Require(in.Weight >= 1 && in.Weight <= 40, "weight", "Bobot harus 1-40")
	switch in.Type {
	case "REGEX":
		c.Length("pattern", in.Pattern, 1, 300)
		_, err := regexp.Compile("(?i)" + in.Pattern)
		c.Require(err == nil, "pattern", "Ekspresi reguler tidak valid (lookahead dan backreference tidak didukung)")
	case "KEYWORD":
		k := keywords(in.Pattern)
		c.Require(len(in.Pattern) <= 4000 && len(k) >= 1 && len(k) <= 100, "pattern", "Isi 1-100 kata kunci, satu per baris")
		c.Require(!slices.ContainsFunc(k, func(s string) bool { return len([]rune(s)) < 3 }), "pattern", "Setiap kata kunci minimal 3 karakter")
	default:
		c.Require(false, "type", "Tipe aturan tidak dikenal")
	}
	return c.Err()
}

func toRule(r RuleRow) Rule {
	return Rule{r.ID, r.Name, r.Category, r.Type, r.Pattern, r.Severity, int(r.Weight), r.Explanation}
}

// ActiveRules mengambil aturan aktif dari database.
func (s *Service) ActiveRules(ctx context.Context) ([]Rule, error) {
	rows, err := s.q.ActiveRules(ctx)
	out := make([]Rule, len(rows))
	for i, r := range rows {
		out[i] = toRule(r)
	}
	return out, err
}

// Text memeriksa syarat teks: tidak kosong dan tidak melebihi batas.
func (s *Service) Text(ctx context.Context, text string) (Result, error) {
	c := platform.Check{}
	c.Require(strings.TrimSpace(text) != "", "text", "Teks wajib diisi")
	c.Require(len([]rune(text)) <= MaxTextLength, "text", "Teks terlalu panjang")
	if err := c.Err(); err != nil {
		return Result{}, err
	}
	rules, err := s.ActiveRules(ctx)
	if err != nil {
		return Result{}, err
	}
	return Analyze(text, rules), nil
}

type NewScan struct {
	UserID, Title string
	Result        Result
	TextLength    int
	RawText       string // hanya diisi bila pengguna menyetujui
	XP            int
}

// Save menyimpan hasil. Teks asli selalu disamarkan lebih dulu.
func (s *Service) Save(ctx context.Context, n NewScan) (Scan, error) {
	c := platform.Check{}
	c.Length("title", n.Title, 0, 120)
	if err := c.Err(); err != nil {
		return Scan{}, err
	}
	var raw *string
	if n.RawText != "" {
		redacted := Redact(n.RawText)
		raw = &redacted
	}
	var out Scan
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		var err error
		out, err = q.CreateScan(ctx, db.CreateScanParams{ID: platform.NewID(), UserID: n.UserID, Title: platform.Optional(n.Title),
			RiskScore: int32(n.Result.Score), RiskLevel: n.Result.Level, TextLength: int32(n.TextLength),
			OriginalText: raw, RawTextConsent: raw != nil, XpAwarded: int32(n.XP)})
		if err != nil {
			return err
		}
		for _, i := range n.Result.Indicators {
			ruleID := i.ID
			if err := q.AddIndicator(ctx, db.AddIndicatorParams{ID: platform.NewID(), ScanID: out.ID, RuleID: &ruleID, Name: i.Name,
				Category: i.Category, Severity: i.Severity, Weight: int32(i.Weight), Explanation: i.Explanation}); err != nil {
				return err
			}
		}
		return nil
	})
	return out, err
}

type Filter struct {
	Q, Risk, Sort string
	From, To      *time.Time
	Page          platform.Page
}

func (s *Service) History(ctx context.Context, userID string, f Filter) ([]Scan, int64, error) {
	like, risk := platform.Like(f.Q), platform.Optional(f.Risk)
	items, err := s.q.ListScans(ctx, db.ListScansParams{UserID: userID, Risk: risk, FromAt: f.From, ToAt: f.To, Q: like, Sort: f.Sort, Lim: f.Page.Limit(), Off: f.Page.Offset()})
	if err != nil {
		return nil, 0, err
	}
	total, err := s.q.CountScans(ctx, db.CountScansParams{UserID: userID, Risk: risk, FromAt: f.From, ToAt: f.To, Q: like})
	return items, total, err
}

func (s *Service) Indicators(ctx context.Context, scanIDs []string) (map[string][]Indicator, error) {
	rows, err := s.q.IndicatorsFor(ctx, scanIDs)
	out := map[string][]Indicator{}
	for _, r := range rows {
		out[r.ScanID] = append(out[r.ScanID], r)
	}
	return out, err
}

// Get requires: scan milik pengguna.
func (s *Service) Get(ctx context.Context, userID, id string) (Scan, error) {
	sc, err := s.q.GetOwnedScan(ctx, db.GetOwnedScanParams{ID: id, UserID: userID})
	return sc, platform.DB(err, "Riwayat analisis")
}

// Delete requires: scan milik pengguna.
func (s *Service) Delete(ctx context.Context, userID, id string) error {
	n, err := s.q.DeleteOwnedScan(ctx, db.DeleteOwnedScanParams{ID: id, UserID: userID})
	if err == nil && n == 0 {
		return platform.NotFound("Riwayat analisis")
	}
	return err
}

func (s *Service) XPScansSince(ctx context.Context, userID string, since time.Time) (int64, error) {
	return s.q.CountXPScansSince(ctx, db.CountXPScansSinceParams{UserID: userID, CreatedAt: since})
}

// RiskCounts menghitung scan per level; userID kosong berarti semua pengguna.
func (s *Service) RiskCounts(ctx context.Context, userID string) (map[string]int64, error) {
	rows, err := s.q.CountByRisk(ctx, platform.Optional(userID))
	out := map[string]int64{RiskLow: 0, RiskMedium: 0, RiskHigh: 0}
	for _, r := range rows {
		out[r.RiskLevel] = r.Total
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

func (s *Service) Recent(ctx context.Context, userID string, n int) ([]Scan, error) {
	return s.q.RecentScans(ctx, db.RecentScansParams{UserID: userID, Limit: int32(n)})
}

func (s *Service) TimesSince(ctx context.Context, userID string, since time.Time) ([]time.Time, error) {
	return s.q.ScanTimesSince(ctx, db.ScanTimesSinceParams{UserID: platform.Optional(userID), Since: since})
}

func (s *Service) Rules(ctx context.Context, q, category string, active *bool) ([]RuleRow, error) {
	return s.q.ListRules(ctx, db.ListRulesParams{Q: platform.Like(q), Category: platform.Optional(category), Active: active})
}

func (s *Service) Rule(ctx context.Context, id string) (RuleRow, error) {
	r, err := s.q.GetRule(ctx, id)
	return r, platform.DB(err, "Aturan")
}

func (s *Service) CreateRule(ctx context.Context, in RuleInput) (RuleRow, error) {
	if err := CheckRule(&in); err != nil {
		return RuleRow{}, err
	}
	r, err := s.q.CreateRule(ctx, db.CreateRuleParams{ID: platform.NewID(), Name: in.Name, Category: in.Category, Type: in.Type,
		Pattern: in.Pattern, Severity: in.Severity, Weight: int32(in.Weight), Explanation: in.Explanation, IsActive: in.IsActive == nil || *in.IsActive})
	return r, platform.DB(err, "Aturan")
}

// UpdateRule dengan nama kosong hanya mengubah status aktif.
func (s *Service) UpdateRule(ctx context.Context, id string, in RuleInput) (RuleRow, error) {
	old, err := s.Rule(ctx, id)
	if err != nil {
		return old, err
	}
	p := db.UpdateRuleParams{ID: id, Name: old.Name, Category: old.Category, Type: old.Type, Pattern: old.Pattern,
		Severity: old.Severity, Weight: old.Weight, Explanation: old.Explanation, IsActive: old.IsActive}
	if in.Name != "" {
		if err := CheckRule(&in); err != nil {
			return old, err
		}
		p.Name, p.Category, p.Type, p.Pattern, p.Severity, p.Weight, p.Explanation = in.Name, in.Category, in.Type, in.Pattern, in.Severity, int32(in.Weight), in.Explanation
	}
	if in.IsActive != nil {
		p.IsActive = *in.IsActive
	}
	r, err := s.q.UpdateRule(ctx, p)
	return r, platform.DB(err, "Aturan")
}

// DeleteRule requires: aturan ada.
func (s *Service) DeleteRule(ctx context.Context, id string) error {
	if _, err := s.Rule(ctx, id); err != nil {
		return err
	}
	return platform.DB(s.q.DeleteRule(ctx, id), "Aturan")
}

func (s *Service) ActiveRuleCount(ctx context.Context) (int64, error) {
	return s.q.CountActiveRules(ctx)
}
