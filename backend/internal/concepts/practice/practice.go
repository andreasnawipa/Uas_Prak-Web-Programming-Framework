// Package practice mengelola skenario latihan dan jawaban pengguna.
package practice

import (
	"context"
	"math/rand/v2"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/practice/db"
	"trustguard/backend/internal/platform"
)

var Difficulties = []string{"EASY", "MEDIUM", "HARD"}

type (
	Scenario   = db.Scenario
	Option     = db.ScenarioOption
	AttemptRow = db.ListAttemptsRow
	Stats      = db.UserStatsRow
)

type OptionInput struct {
	ID        string  `json:"id"`
	Text      string  `json:"text"`
	IsCorrect bool    `json:"isCorrect"`
	Feedback  *string `json:"feedback"`
}

type Input struct {
	Title       string        `json:"title"`
	Description string        `json:"description"`
	CategoryID  string        `json:"categoryId"`
	Difficulty  string        `json:"difficulty"`
	Explanation string        `json:"explanation"`
	IsActive    *bool         `json:"isActive"`
	Options     []OptionInput `json:"options"`
}

// Check memeriksa syarat skenario: 2-6 pilihan dengan tepat satu jawaban benar.
func Check(in *Input) error {
	in.Title, in.Description, in.Explanation = strings.TrimSpace(in.Title), strings.TrimSpace(in.Description), strings.TrimSpace(in.Explanation)
	c := platform.Check{}
	c.Length("title", in.Title, 5, 150)
	c.Length("description", in.Description, 20, 3000)
	c.Length("explanation", in.Explanation, 10, 2000)
	c.Require(in.CategoryID != "", "categoryId", "Kategori wajib diisi")
	c.Require(slices.Contains(Difficulties, in.Difficulty), "difficulty", "Tingkat tidak dikenal")
	c.Require(len(in.Options) >= 2 && len(in.Options) <= 6, "options", "Isi 2-6 pilihan jawaban")
	correct := 0
	for i := range in.Options {
		in.Options[i].Text = strings.TrimSpace(in.Options[i].Text)
		c.Length("options", in.Options[i].Text, 1, 500)
		if in.Options[i].IsCorrect {
			correct++
		}
	}
	c.Require(correct == 1, "options", "Harus ada tepat satu jawaban benar")
	return c.Err()
}

type Service struct {
	pool *pgxpool.Pool
	q    *db.Queries
}

func New(pool *pgxpool.Pool) *Service { return &Service{pool, db.New(pool)} }

func (s *Service) All(ctx context.Context) ([]Scenario, error) { return s.q.ListScenarios(ctx) }

// Active mengembalikan skenario aktif. Bila random > 0, urutannya diacak dan dipotong.
func (s *Service) Active(ctx context.Context, category, difficulty string, allowed func(categoryID string) bool, random int) ([]Scenario, error) {
	rows, err := s.q.ListActive(ctx, db.ListActiveParams{Category: platform.Optional(category), Difficulty: platform.Optional(difficulty)})
	if err != nil {
		return nil, err
	}
	rows = slices.DeleteFunc(rows, func(r Scenario) bool { return !allowed(r.CategoryID) })
	if random > 0 {
		rand.Shuffle(len(rows), func(i, j int) { rows[i], rows[j] = rows[j], rows[i] })
		rows = rows[:min(random, len(rows))]
	}
	return rows, nil
}

func (s *Service) Options(ctx context.Context, ids []string) (map[string][]Option, error) {
	rows, err := s.q.OptionsFor(ctx, ids)
	out := map[string][]Option{}
	for _, r := range rows {
		out[r.ScenarioID] = append(out[r.ScenarioID], r)
	}
	return out, err
}

func (s *Service) Get(ctx context.Context, id string) (Scenario, []Option, error) {
	sc, err := s.q.GetScenario(ctx, id)
	if err != nil {
		return sc, nil, platform.DB(err, "Skenario")
	}
	opts, err := s.Options(ctx, []string{id})
	return sc, opts[id], err
}

// Save membuat skenario baru (id kosong) atau memperbaruinya. Opsi lama dipertahankan agar riwayat tidak hilang.
func (s *Service) Save(ctx context.Context, id string, in Input) (Scenario, error) {
	if err := Check(&in); err != nil {
		return Scenario{}, err
	}
	var existing []Option
	if id != "" {
		var err error
		if _, existing, err = s.Get(ctx, id); err != nil {
			return Scenario{}, err
		}
	}
	active := in.IsActive == nil || *in.IsActive
	var out Scenario
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		var err error
		if id == "" {
			out, err = q.CreateScenario(ctx, db.CreateScenarioParams{ID: platform.NewID(), Title: in.Title, Description: in.Description, CategoryID: in.CategoryID, Difficulty: in.Difficulty, Explanation: in.Explanation, IsActive: active})
		} else {
			out, err = q.UpdateScenario(ctx, db.UpdateScenarioParams{ID: id, Title: in.Title, Description: in.Description, CategoryID: in.CategoryID, Difficulty: in.Difficulty, Explanation: in.Explanation, IsActive: active})
		}
		if err != nil {
			return err
		}
		old := func(oid string) bool {
			return slices.ContainsFunc(existing, func(o Option) bool { return o.ID == oid })
		}
		keep := []string{}
		for _, o := range in.Options {
			if old(o.ID) {
				keep = append(keep, o.ID)
			}
		}
		if err := q.PruneOptions(ctx, db.PruneOptionsParams{ScenarioID: out.ID, Keep: keep}); err != nil {
			return err
		}
		for i, o := range in.Options {
			if old(o.ID) {
				err = q.UpdateOption(ctx, db.UpdateOptionParams{ID: o.ID, Text: o.Text, IsCorrect: o.IsCorrect, Feedback: o.Feedback, Position: int32(i)})
			} else {
				err = q.AddOption(ctx, db.AddOptionParams{ID: platform.NewID(), ScenarioID: out.ID, Text: o.Text, IsCorrect: o.IsCorrect, Feedback: o.Feedback, Position: int32(i)})
			}
			if err != nil {
				return err
			}
		}
		return nil
	})
	return out, platform.DB(err, "Skenario")
}

// Delete requires: skenario ada.
func (s *Service) Delete(ctx context.Context, id string) error {
	if _, _, err := s.Get(ctx, id); err != nil {
		return err
	}
	return platform.DB(s.q.DeleteScenario(ctx, id), "Skenario")
}

type Outcome struct {
	Correct    bool
	CorrectID  string
	Chosen     Option
	Scenario   Scenario
	FirstSolve bool
}

// Answer requires: skenario aktif dan pilihan milik skenario itu. xpFor menentukan XP jawaban benar pertama.
func (s *Service) Answer(ctx context.Context, userID, scenarioID, optionID string, xpFor func(difficulty string) int) (Outcome, int, error) {
	sc, opts, err := s.Get(ctx, scenarioID)
	if err != nil {
		return Outcome{}, 0, err
	}
	if !sc.IsActive {
		return Outcome{}, 0, platform.NotFound("Skenario")
	}
	out := Outcome{Scenario: sc}
	found := false
	for _, o := range opts {
		if o.ID == optionID {
			out.Chosen, out.Correct, found = o, o.IsCorrect, true
		}
		if o.IsCorrect {
			out.CorrectID = o.ID
		}
	}
	if !found {
		return out, 0, platform.Fail(422, "INVALID_OPTION", "Pilihan jawaban bukan bagian dari skenario ini.")
	}
	rewarded, err := s.q.HasRewarded(ctx, db.HasRewardedParams{UserID: userID, ScenarioID: scenarioID})
	if err != nil {
		return out, 0, err
	}
	xp := 0
	out.FirstSolve = out.Correct && !rewarded
	if out.FirstSolve {
		xp = xpFor(sc.Difficulty)
	}
	err = s.q.CreateAttempt(ctx, db.CreateAttemptParams{ID: platform.NewID(), UserID: userID, ScenarioID: scenarioID, OptionID: &optionID, IsCorrect: out.Correct, XpAwarded: int32(xp)})
	return out, xp, err
}

func (s *Service) Solved(ctx context.Context, userID string) (map[string]bool, error) {
	ids, err := s.q.SolvedIDs(ctx, userID)
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = true
	}
	return out, err
}

func (s *Service) Attempts(ctx context.Context, userID string, p platform.Page) ([]AttemptRow, int64, error) {
	rows, err := s.q.ListAttempts(ctx, db.ListAttemptsParams{UserID: userID, Lim: p.Limit(), Off: p.Offset()})
	if err != nil {
		return nil, 0, err
	}
	st, err := s.q.UserStats(ctx, userID)
	return rows, st.Attempts, err
}

func (s *Service) UserStats(ctx context.Context, userID string) (Stats, error) {
	return s.q.UserStats(ctx, userID)
}
func (s *Service) ActiveCount(ctx context.Context) (int64, error) {
	return s.q.CountActiveScenarios(ctx)
}
func (s *Service) AttemptCount(ctx context.Context) (int64, error) { return s.q.CountAttempts(ctx) }

func (s *Service) CountByCategory(ctx context.Context) (map[string]int64, error) {
	rows, err := s.q.CountByCategory(ctx)
	out := map[string]int64{}
	for _, r := range rows {
		out[r.CategoryID] = r.Total
	}
	return out, err
}

func (s *Service) AttemptsByScenario(ctx context.Context) (map[string]int64, error) {
	rows, err := s.q.AttemptCountsByScenario(ctx)
	out := map[string]int64{}
	for _, r := range rows {
		out[r.ScenarioID] = r.Total
	}
	return out, err
}

func (s *Service) AttemptsByUsers(ctx context.Context, ids []string) (map[string]int64, error) {
	rows, err := s.q.CountAttemptsByUsers(ctx, ids)
	out := map[string]int64{}
	for _, r := range rows {
		out[r.UserID] = r.Total
	}
	return out, err
}

func (s *Service) TimesSince(ctx context.Context, userID string, since time.Time) ([]time.Time, error) {
	return s.q.AttemptTimesSince(ctx, db.AttemptTimesSinceParams{UserID: userID, CreatedAt: since})
}
