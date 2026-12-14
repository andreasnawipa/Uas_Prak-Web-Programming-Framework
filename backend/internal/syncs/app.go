// Package syncs adalah satu-satunya tempat concept digabungkan.
package syncs

import (
	"context"
	"slices"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/concepts/audit"
	"trustguard/backend/internal/concepts/categories"
	"trustguard/backend/internal/concepts/guides"
	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/concepts/reporting"
	"trustguard/backend/internal/concepts/rewards"
	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/integrations/safebrowsing"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/urlcheck"
)

type App struct {
	Accounts   *accounts.Service
	Audit      *audit.Service
	Categories *categories.Service
	Guides     *guides.Service
	Practice   *practice.Service
	Reporting  *reporting.Service
	Rewards    *rewards.Service
	Scanning   *scanning.Service
	Reputation safebrowsing.Checker
	Clock      platform.Clock
}

func New(pool *pgxpool.Pool, uploadDir string, clock platform.Clock, rep safebrowsing.Checker) *App {
	return &App{accounts.New(pool), audit.New(pool), categories.New(pool), guides.New(pool), practice.New(pool),
		reporting.New(pool, uploadDir), rewards.New(pool), scanning.New(pool), rep, clock}
}

type Reward struct {
	XPAwarded int             `json:"xpAwarded"`
	TotalXP   int             `json:"totalXp"`
	Level     int             `json:"level"`
	LeveledUp bool            `json:"leveledUp"`
	NewBadges []rewards.Badge `json:"newBadges"`
}

type learning struct {
	rewards.Stats
	Attempts, Correct int
}

func (a *App) stats(ctx context.Context, userID string, xp int) (learning, error) {
	var out learning
	risk, err := a.Scanning.RiskCounts(ctx, userID)
	if err != nil {
		return out, err
	}
	pr, err := a.Practice.UserStats(ctx, userID)
	if err != nil {
		return out, err
	}
	reports, err := a.Reporting.CountByUsers(ctx, []string{userID})
	if err != nil {
		return out, err
	}
	progress, _, err := a.Guides.Progress(ctx, userID)
	if err != nil {
		return out, err
	}
	out.Stats = rewards.Stats{Scans: int(risk["LOW"] + risk["MEDIUM"] + risk["HIGH"]), ChallengesSolved: int(pr.Solved),
		Reports: int(reports[userID]), GuidesCompleted: a.Guides.Completed(progress), Level: rewards.Level(xp), XP: xp}
	out.Attempts, out.Correct = int(pr.Attempts), int(pr.Correct)
	return out, nil
}

// reward: setiap aksi yang memberi XP diikuti penambahan XP dan pemeriksaan badge.
func (a *App) reward(ctx context.Context, userID string, amount int) (Reward, error) {
	total, err := a.Rewards.AddXP(ctx, userID, amount)
	if err != nil {
		return Reward{}, err
	}
	st, err := a.stats(ctx, userID, total)
	if err != nil {
		return Reward{}, err
	}
	fresh, err := a.Rewards.Unlock(ctx, userID, st.Stats)
	level := rewards.Level(total)
	return Reward{amount, total, level, level > rewards.Level(total-amount), fresh}, err
}

type SaveScanInput struct {
	Title, Text string
	SaveRawText bool
}

type SavedScan struct {
	ID             string `json:"id"`
	RiskScore      int    `json:"riskScore"`
	RiskLevel      string `json:"riskLevel"`
	IndicatorCount int    `json:"indicatorCount"`
	RawTextStored  bool   `json:"rawTextStored"`
	Reward         Reward `json:"reward"`
}

// SaveScan: server menganalisis ulang, sehingga skor dari klien tidak pernah dipercaya.
func (a *App) SaveScan(ctx context.Context, userID string, in SaveScanInput) (SavedScan, error) {
	result, err := a.Scanning.Text(ctx, in.Text)
	if err != nil {
		return SavedScan{}, err
	}
	length := len([]rune(in.Text))
	xp := 0
	if length >= rewards.ScanMinText {
		n, err := a.Scanning.XPScansSince(ctx, userID, a.Clock.StartOfToday())
		if err != nil {
			return SavedScan{}, err
		}
		if n < rewards.ScanDailyLimit {
			xp = rewards.ScanSavedXP
		}
	}
	raw := ""
	if in.SaveRawText {
		raw = in.Text
	}
	sc, err := a.Scanning.Save(ctx, scanning.NewScan{UserID: userID, Title: in.Title, Result: result, TextLength: length, RawText: raw, XP: xp})
	if err != nil {
		return SavedScan{}, err
	}
	rw, err := a.reward(ctx, userID, xp)
	return SavedScan{sc.ID, result.Score, result.Level, len(result.Indicators), raw != "", rw}, err
}

func (a *App) AssessFile(ctx context.Context, f scanning.FileContent) (scanning.Assessment, error) {
	c := platform.Check{}
	c.Require(len([]rune(f.Text)) <= scanning.MaxFileTextLength, "text", "Teks terlalu panjang")
	c.Require(len(f.Links) <= 500, "links", "Terlalu banyak tautan")
	c.Require(len(f.Findings) <= 50, "findings", "Terlalu banyak temuan")
	for _, x := range f.Findings {
		c.Require(x.Weight >= 0 && x.Weight <= 100, "findings", "Bobot temuan tidak valid")
	}
	if err := c.Err(); err != nil {
		return scanning.Assessment{}, err
	}
	rules, err := a.Scanning.ActiveRules(ctx)
	if err != nil {
		return scanning.Assessment{}, err
	}
	return scanning.AssessFile(f, rules), nil
}

type URLResult struct {
	Analysis   urlcheck.Analysis   `json:"analysis"`
	Reputation safebrowsing.Result `json:"reputation"`
}

// CheckURL: analisis heuristik, lalu reputasi eksternal bila host publik.
func (a *App) CheckURL(ctx context.Context, raw string) (URLResult, error) {
	c := platform.Check{}
	c.Length("url", raw, 1, 2048)
	if err := c.Err(); err != nil {
		return URLResult{}, err
	}
	an := urlcheck.Analyze(raw)
	rep := safebrowsing.Result{Status: "skipped", Message: "URL tidak valid atau alamat lokal; tidak dikirim ke pihak ketiga."}
	if an.Valid && !urlcheck.IsPrivateOrLocalHost(an.Hostname) {
		rep = a.Reputation.Check(ctx, an.NormalizedURL)
	}
	if an.Valid && rep.Status == "flagged" {
		an.RiskScore, an.RiskLevel = max(an.RiskScore, 80), "HIGH"
	}
	return URLResult{an, rep}, nil
}

type ReportResult struct {
	Report ReportRow `json:"report"`
	Reward Reward    `json:"reward"`
}

// SubmitReport requires: kategori ada dan aktif. XP dibatasi per hari.
func (a *App) SubmitReport(ctx context.Context, d reporting.Draft) (ReportResult, error) {
	cat, err := a.Categories.Get(ctx, d.CategoryID)
	if err != nil || !cat.IsActive {
		return ReportResult{}, platform.Check{"categoryId": {"Kategori tidak valid"}}.Err()
	}
	n, err := a.Reporting.XPSince(ctx, d.UserID, a.Clock.StartOfToday())
	if err != nil {
		return ReportResult{}, err
	}
	d.XP = 0
	if n < rewards.ReportDailyLimit {
		d.XP = rewards.ReportXP
	}
	r, err := a.Reporting.Submit(ctx, d)
	if err != nil {
		return ReportResult{}, err
	}
	rw, err := a.reward(ctx, d.UserID, d.XP)
	return ReportResult{reportRow(r, ref(cat)), rw}, err
}

type Answer struct {
	IsCorrect       bool    `json:"isCorrect"`
	CorrectOptionID string  `json:"correctOptionId"`
	Explanation     string  `json:"explanation"`
	ChosenFeedback  *string `json:"chosenFeedback"`
	XPAwarded       int     `json:"xpAwarded"`
	RepeatNoXP      bool    `json:"repeatNoXp"`
	Reward          Reward  `json:"reward"`
}

// AnswerChallenge: jawaban benar pertama memberi XP.
func (a *App) AnswerChallenge(ctx context.Context, userID, scenarioID, optionID string) (Answer, error) {
	o, xp, err := a.Practice.Answer(ctx, userID, scenarioID, optionID, func(d string) int { return rewards.ChallengeXP[d] })
	if err != nil {
		return Answer{}, err
	}
	rw, err := a.reward(ctx, userID, xp)
	return Answer{o.Correct, o.CorrectID, o.Scenario.Explanation, o.Chosen.Feedback, xp, o.Correct && !o.FirstSolve, rw}, err
}

type GuideToggle struct {
	Progress  map[string][]string `json:"progress"`
	XPClaimed []string            `json:"xpClaimed"`
	Completed bool                `json:"completed"`
	Reward    Reward              `json:"reward"`
	Total     int                 `json:"total"`
}

// SetGuideItem: panduan yang pertama kali tuntas memberi XP.
func (a *App) SetGuideItem(ctx context.Context, userID, guideID, itemID string, checked bool) (GuideToggle, error) {
	complete, first, err := a.Guides.Set(ctx, userID, guideID, itemID, checked)
	if err != nil {
		return GuideToggle{}, err
	}
	xp := 0
	if first {
		xp = rewards.GuideXP
	}
	rw, err := a.reward(ctx, userID, xp)
	if err != nil {
		return GuideToggle{}, err
	}
	progress, claimed, err := a.Guides.Progress(ctx, userID)
	return GuideToggle{progress, claimed, complete, rw, a.Guides.Total()}, err
}

type BadgeView struct {
	rewards.Badge
	Unlocked   bool       `json:"unlocked"`
	UnlockedAt *time.Time `json:"unlockedAt"`
	Value      int        `json:"value"`
}

func (a *App) Achievements(ctx context.Context, userID string) (map[string]any, error) {
	xp, err := a.Rewards.AddXP(ctx, userID, 0)
	if err != nil {
		return nil, err
	}
	st, err := a.stats(ctx, userID, xp)
	if err != nil {
		return nil, err
	}
	unlocked, err := a.Rewards.Achievements(ctx, userID)
	if err != nil {
		return nil, err
	}
	total, err := a.Practice.ActiveCount(ctx)
	if err != nil {
		return nil, err
	}
	badges, history := []BadgeView{}, []BadgeView{}
	for _, b := range rewards.Badges {
		v := BadgeView{Badge: b, Value: min(st.Value(b.Metric), b.Target)}
		if at, ok := unlocked[b.Key]; ok {
			v.Unlocked, v.UnlockedAt = true, &at
			history = append(history, v)
		}
		badges = append(badges, v)
	}
	slices.SortStableFunc(history, func(x, y BadgeView) int { return y.UnlockedAt.Compare(*x.UnlockedAt) })
	p := rewards.LevelProgress(xp)
	return map[string]any{"xp": xp, "level": p.Level, "xpIntoLevel": p.XPInto, "xpForNext": p.XPForNext, "percent": p.Percent,
		"stats": map[string]int{"scans": st.Scans, "challengesSolved": st.ChallengesSolved, "totalScenarios": int(total), "attempts": st.Attempts,
			"correct": st.Correct, "reports": st.Reports, "guidesCompleted": st.GuidesCompleted, "guidesTotal": a.Guides.Total()},
		"badges": badges, "history": history}, nil
}
