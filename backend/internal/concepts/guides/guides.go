// Package guides mengelola checklist panduan keamanan.
package guides

import (
	"context"
	"slices"

	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/guides/db"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/seeddata"
)

type Service struct {
	q      *db.Queries
	guides map[string][]string
}

func New(pool *pgxpool.Pool) *Service {
	g := map[string][]string{}
	for _, guide := range seeddata.Guides() {
		for _, item := range guide.Items {
			g[guide.ID] = append(g[guide.ID], item.ID)
		}
	}
	return &Service{db.New(pool), g}
}

func (s *Service) Total() int { return len(s.guides) }

func (s *Service) Progress(ctx context.Context, userID string) (map[string][]string, []string, error) {
	rows, err := s.q.Checks(ctx, userID)
	if err != nil {
		return nil, nil, err
	}
	progress := map[string][]string{}
	for _, r := range rows {
		progress[r.GuideID] = append(progress[r.GuideID], r.ItemID)
	}
	claimed, err := s.q.Claims(ctx, userID)
	return progress, claimed, err
}

// Completed menghitung panduan yang seluruh butirnya tercentang.
func (s *Service) Completed(progress map[string][]string) int {
	n := 0
	for id, items := range s.guides {
		if !slices.ContainsFunc(items, func(i string) bool { return !slices.Contains(progress[id], i) }) {
			n++
		}
	}
	return n
}

// Set requires: panduan dan butirnya ada. firstCompletion hanya benar sekali per panduan.
func (s *Service) Set(ctx context.Context, userID, guideID, itemID string, checked bool) (complete, firstCompletion bool, err error) {
	items, ok := s.guides[guideID]
	if !ok || !slices.Contains(items, itemID) {
		return false, false, platform.NotFound("Panduan atau butir checklist")
	}
	if checked {
		err = s.q.Check(ctx, db.CheckParams{UserID: userID, GuideID: guideID, ItemID: itemID})
	} else {
		err = s.q.Uncheck(ctx, db.UncheckParams{UserID: userID, GuideID: guideID, ItemID: itemID})
	}
	if err != nil {
		return
	}
	progress, _, err := s.Progress(ctx, userID)
	if err != nil {
		return
	}
	complete = !slices.ContainsFunc(items, func(i string) bool { return !slices.Contains(progress[guideID], i) })
	if complete {
		var n int64
		n, err = s.q.Claim(ctx, db.ClaimParams{UserID: userID, GuideID: guideID})
		firstCompletion = n > 0
	}
	return
}
