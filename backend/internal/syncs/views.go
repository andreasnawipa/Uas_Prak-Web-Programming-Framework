package syncs

import (
	"context"
	randShuffleSrc "math/rand/v2"
	"slices"
	"time"

	"trustguard/backend/internal/concepts/categories"
	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/concepts/reporting"
	"trustguard/backend/internal/concepts/rewards"
	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/platform"
)

type Ref struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

func ref(c categories.Category) Ref { return Ref{c.ID, c.Name} }

type UserRef struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (a *App) categoryMap(ctx context.Context) (map[string]categories.Category, error) {
	list, err := a.Categories.List(ctx)
	out := map[string]categories.Category{}
	for _, c := range list {
		out[c.ID] = c
	}
	return out, err
}

// ── Riwayat scan ──

type ScanRow struct {
	scanning.Scan
	IndicatorCount  int                  `json:"indicatorCount"`
	Indicators      []scanning.Indicator `json:"indicators"`
	Recommendations []string             `json:"recommendations,omitempty"`
}

func (a *App) History(ctx context.Context, userID string, f scanning.Filter) (platform.Paginated[ScanRow], error) {
	var empty platform.Paginated[ScanRow]
	items, total, err := a.Scanning.History(ctx, userID, f)
	if err != nil {
		return empty, err
	}
	ids := []string{}
	for _, s := range items {
		ids = append(ids, s.ID)
	}
	ind, err := a.Scanning.Indicators(ctx, ids)
	if err != nil {
		return empty, err
	}
	rows := []ScanRow{}
	for _, s := range items {
		all := ind[s.ID]
		s.OriginalText = nil // teks hanya dikirim pada halaman detail
		rows = append(rows, ScanRow{Scan: s, IndicatorCount: len(all), Indicators: append([]scanning.Indicator{}, all[:min(3, len(all))]...)})
	}
	return platform.NewPaginated(rows, total, f.Page), nil
}

func (a *App) ScanDetail(ctx context.Context, userID, id string) (ScanRow, error) {
	s, err := a.Scanning.Get(ctx, userID, id)
	if err != nil {
		return ScanRow{}, err
	}
	ind, err := a.Scanning.Indicators(ctx, []string{id})
	if err != nil {
		return ScanRow{}, err
	}
	all := append([]scanning.Indicator{}, ind[id]...)
	cats := []string{}
	for _, i := range all {
		if !slices.Contains(cats, i.Category) {
			cats = append(cats, i.Category)
		}
	}
	return ScanRow{s, len(all), all, scanning.Recommendations(s.RiskLevel, cats)}, nil
}

// ── Latihan ──

type PublicOption struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

// PublicScenario sengaja tidak memuat kunci jawaban.
type PublicScenario struct {
	ID          string         `json:"id"`
	Title       string         `json:"title"`
	Description string         `json:"description"`
	Difficulty  string         `json:"difficulty"`
	Category    Ref            `json:"category"`
	Options     []PublicOption `json:"options"`
	Solved      bool           `json:"solved"`
}

type PublicCategory struct {
	ID          string  `json:"id"`
	Slug        string  `json:"slug"`
	Name        string  `json:"name"`
	Description *string `json:"description"`
}

func (a *App) ActiveCategories(ctx context.Context) ([]PublicCategory, error) {
	list, err := a.Categories.List(ctx)
	out := []PublicCategory{}
	for _, c := range list {
		if c.IsActive {
			out = append(out, PublicCategory{c.ID, c.Slug, c.Name, c.Description})
		}
	}
	return out, err
}

func (a *App) Challenges(ctx context.Context, userID, category, difficulty string, random int) ([]PublicScenario, error) {
	cats, err := a.categoryMap(ctx)
	if err != nil {
		return nil, err
	}
	list, err := a.Practice.Active(ctx, category, difficulty, func(id string) bool { return cats[id].IsActive }, random)
	if err != nil {
		return nil, err
	}
	solved, err := a.Practice.Solved(ctx, userID)
	if err != nil {
		return nil, err
	}
	ids := []string{}
	for _, s := range list {
		ids = append(ids, s.ID)
	}
	opts, err := a.Practice.Options(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := []PublicScenario{}
	for _, s := range list {
		o := []PublicOption{}
		for _, x := range opts[s.ID] {
			o = append(o, PublicOption{x.ID, x.Text})
		}
		if random > 0 {
			shuffle(o)
		}
		out = append(out, PublicScenario{s.ID, s.Title, s.Description, s.Difficulty, ref(cats[s.CategoryID]), o, solved[s.ID]})
	}
	return out, nil
}

type AttemptView struct {
	ID        string    `json:"id"`
	IsCorrect bool      `json:"isCorrect"`
	XPAwarded int32     `json:"xpAwarded"`
	CreatedAt time.Time `json:"createdAt"`
	Scenario  any       `json:"scenario"`
}

func (a *App) Attempts(ctx context.Context, userID string, p platform.Page) (platform.Paginated[AttemptView], error) {
	var empty platform.Paginated[AttemptView]
	rows, total, err := a.Practice.Attempts(ctx, userID, p)
	if err != nil {
		return empty, err
	}
	cats, err := a.categoryMap(ctx)
	if err != nil {
		return empty, err
	}
	out := []AttemptView{}
	for _, r := range rows {
		out = append(out, AttemptView{r.ID, r.IsCorrect, r.XpAwarded, r.CreatedAt, map[string]any{
			"id": r.ScenarioID, "title": r.Title, "difficulty": r.Difficulty, "category": map[string]string{"name": cats[r.CategoryID].Name}}})
	}
	return platform.NewPaginated(out, total, p), nil
}

type AdminScenario struct {
	practice.Scenario
	Category Ref               `json:"category"`
	Options  []practice.Option `json:"options"`
	Count    map[string]int64  `json:"_count"`
}

func (a *App) AdminScenarios(ctx context.Context) ([]AdminScenario, error) {
	list, err := a.Practice.All(ctx)
	if err != nil {
		return nil, err
	}
	cats, err := a.categoryMap(ctx)
	if err != nil {
		return nil, err
	}
	ids := []string{}
	for _, s := range list {
		ids = append(ids, s.ID)
	}
	opts, err := a.Practice.Options(ctx, ids)
	if err != nil {
		return nil, err
	}
	counts, err := a.Practice.AttemptsByScenario(ctx)
	out := []AdminScenario{}
	for _, s := range list {
		out = append(out, AdminScenario{s, ref(cats[s.CategoryID]), opts[s.ID], map[string]int64{"attempts": counts[s.ID]}})
	}
	return out, err
}

// ── Laporan ──

type ReportRow struct {
	ID           string    `json:"id"`
	Title        string    `json:"title"`
	Status       string    `json:"status"`
	IncidentDate time.Time `json:"incidentDate"`
	CreatedAt    time.Time `json:"createdAt"`
	EvidenceName *string   `json:"evidenceName"`
	Category     Ref       `json:"category"`
	User         *UserRef  `json:"user,omitempty"`
}

func reportRow(r reporting.Report, c Ref) ReportRow {
	return ReportRow{r.ID, r.Title, r.Status, r.IncidentDate, r.CreatedAt, r.EvidenceName, c, nil}
}

// Reports: admin=true menampilkan semua laporan dan boleh mencari berdasarkan pelapor.
func (a *App) Reports(ctx context.Context, f reporting.Filter, admin bool) (platform.Paginated[ReportRow], error) {
	var empty platform.Paginated[ReportRow]
	var err error
	if admin {
		f.ByStatus = true
		if f.MatchUsers, err = a.Accounts.SearchIDs(ctx, f.Q); err != nil {
			return empty, err
		}
	}
	items, total, err := a.Reporting.List(ctx, f)
	if err != nil {
		return empty, err
	}
	cats, err := a.categoryMap(ctx)
	if err != nil {
		return empty, err
	}
	ids := []string{}
	for _, r := range items {
		ids = append(ids, r.UserID)
	}
	users, err := a.Accounts.ByIDs(ctx, ids)
	if err != nil {
		return empty, err
	}
	out := []ReportRow{}
	for _, r := range items {
		row := reportRow(r, ref(cats[r.CategoryID]))
		if u, ok := users[r.UserID]; ok && admin {
			row.User = &UserRef{u.ID, u.Name, u.Email}
		}
		out = append(out, row)
	}
	return platform.NewPaginated(out, total, f.Page), nil
}

type ReportDetail struct {
	reporting.Report
	HasEvidence bool     `json:"hasEvidence"`
	Category    Ref      `json:"category"`
	User        *UserRef `json:"user,omitempty"`
	Reviewer    any      `json:"reviewer"`
}

// ReportDetail requires: pemilik laporan, kecuali diminta sebagai admin.
func (a *App) ReportDetail(ctx context.Context, userID, id string, admin bool) (ReportDetail, error) {
	r, err := a.Reporting.Get(ctx, id)
	if err != nil {
		return ReportDetail{}, err
	}
	if !admin && r.UserID != userID {
		return ReportDetail{}, platform.NotFound("Laporan")
	}
	cat, err := a.Categories.Get(ctx, r.CategoryID)
	if err != nil {
		return ReportDetail{}, err
	}
	out := ReportDetail{Report: r, HasEvidence: r.EvidencePath != nil, Category: ref(cat)}
	out.EvidencePath = nil
	if admin {
		if u, err := a.Accounts.Get(ctx, r.UserID); err == nil {
			out.User = &UserRef{u.ID, u.Name, u.Email}
		}
		if r.ReviewedByID != nil {
			if u, err := a.Accounts.Get(ctx, *r.ReviewedByID); err == nil {
				out.Reviewer = map[string]string{"name": u.Name}
			}
		}
	}
	return out, nil
}

// Evidence requires: pemilik laporan atau admin.
func (a *App) Evidence(ctx context.Context, userID string, admin bool, id string) (reporting.Report, []byte, error) {
	r, err := a.Reporting.Get(ctx, id)
	if err != nil || (!admin && r.UserID != userID) {
		return r, nil, platform.NotFound("Bukti")
	}
	b, err := a.Reporting.Evidence(r)
	return r, b, err
}

// ── Dashboard ──

type RecentItem struct {
	Type      string    `json:"type"`
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Level     *string   `json:"level"`
	Score     *int32    `json:"score"`
	Correct   *bool     `json:"correct"`
	CreatedAt time.Time `json:"createdAt"`
}

func distribution(m map[string]int64) []map[string]any {
	out := []map[string]any{}
	for _, l := range []string{"HIGH", "MEDIUM", "LOW"} {
		out = append(out, map[string]any{"level": l, "count": m[l]})
	}
	return out
}

func (a *App) Overview(ctx context.Context, userID string) (map[string]any, error) {
	dist, err := a.Scanning.RiskCounts(ctx, userID)
	if err != nil {
		return nil, err
	}
	scans, err := a.Scanning.Recent(ctx, userID, 6)
	if err != nil {
		return nil, err
	}
	attempts, _, err := a.Practice.Attempts(ctx, userID, platform.Page{Number: 1, Size: 6})
	if err != nil {
		return nil, err
	}
	total, err := a.Practice.ActiveCount(ctx)
	if err != nil {
		return nil, err
	}
	xp, err := a.Rewards.AddXP(ctx, userID, 0)
	if err != nil {
		return nil, err
	}
	st, err := a.stats(ctx, userID, xp)
	if err != nil {
		return nil, err
	}
	badges, err := a.Rewards.Achievements(ctx, userID)
	if err != nil {
		return nil, err
	}
	recent := []RecentItem{}
	for _, s := range scans {
		title := "Analisis pesan"
		if s.Title != nil {
			title = *s.Title
		}
		level, score := s.RiskLevel, s.RiskScore
		recent = append(recent, RecentItem{"scan", s.ID, title, &level, &score, nil, s.CreatedAt})
	}
	for _, x := range attempts {
		ok := x.IsCorrect
		recent = append(recent, RecentItem{"challenge", x.ID, x.Title, nil, nil, &ok, x.CreatedAt})
	}
	slices.SortStableFunc(recent, func(x, y RecentItem) int { return y.CreatedAt.Compare(x.CreatedAt) })
	accuracy := 0
	if st.Attempts > 0 {
		accuracy = (st.Correct*200 + st.Attempts) / (2 * st.Attempts)
	}
	p := rewards.LevelProgress(xp)
	return map[string]any{
		"totals":       map[string]any{"scans": st.Scans, "high": dist["HIGH"], "medium": dist["MEDIUM"], "low": dist["LOW"]},
		"distribution": distribution(dist),
		"challenge":    map[string]any{"attempts": st.Attempts, "correct": st.Correct, "solved": st.ChallengesSolved, "totalScenarios": total, "accuracy": accuracy},
		"progress": map[string]any{"level": p.Level, "xpIntoLevel": p.XPInto, "xpForNext": p.XPForNext, "percent": p.Percent, "xp": xp,
			"guidesCompleted": st.GuidesCompleted, "guidesTotal": a.Guides.Total(), "badges": len(badges)},
		"recent": recent[:min(8, len(recent))],
	}, nil
}

// series menghitung kejadian per hari untuk n hari terakhir.
func (a *App) series(days int, sources map[string][]time.Time) []map[string]any {
	out, index := []map[string]any{}, map[string]map[string]any{}
	for _, k := range a.Clock.LastDays(days) {
		row := map[string]any{"date": k}
		for name := range sources {
			row[name] = 0
		}
		index[k] = row
		out = append(out, row)
	}
	for name, times := range sources {
		for _, t := range times {
			if row, ok := index[a.Clock.DayKey(t)]; ok {
				row[name] = row[name].(int) + 1
			}
		}
	}
	return out
}

func (a *App) since(days int) time.Time {
	t, _ := a.Clock.StartOfDay(a.Clock.LastDays(days)[0])
	return t
}

func (a *App) Activity(ctx context.Context, userID string, days int) ([]map[string]any, error) {
	scans, err := a.Scanning.TimesSince(ctx, userID, a.since(days))
	if err != nil {
		return nil, err
	}
	attempts, err := a.Practice.TimesSince(ctx, userID, a.since(days))
	if err != nil {
		return nil, err
	}
	return a.series(days, map[string][]time.Time{"scans": scans, "challenges": attempts}), nil
}

func shuffle(o []PublicOption) {
	randShuffleSrc.Shuffle(len(o), func(i, j int) { o[i], o[j] = o[j], o[i] })
}
