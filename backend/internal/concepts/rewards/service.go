package rewards

import (
	"context"
	"slices"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/rewards/db"
)

type Service struct{ q *db.Queries }

func New(pool *pgxpool.Pool) *Service { return &Service{db.New(pool)} }

// AddXP requires: amount tidak negatif. Mengembalikan total XP.
func (s *Service) AddXP(ctx context.Context, userID string, amount int) (int, error) {
	xp, err := s.q.AddXP(ctx, db.AddXPParams{UserID: userID, Xp: int32(max(0, amount))})
	return int(xp), err
}

func (s *Service) XPByUsers(ctx context.Context, ids []string) (map[string]int, error) {
	rows, err := s.q.XPByUsers(ctx, ids)
	out := map[string]int{}
	for _, r := range rows {
		out[r.UserID] = int(r.Xp)
	}
	return out, err
}

func (s *Service) Achievements(ctx context.Context, userID string) (map[string]time.Time, error) {
	rows, err := s.q.ListAchievements(ctx, userID)
	out := map[string]time.Time{}
	for _, r := range rows {
		out[r.Key] = r.UnlockedAt
	}
	return out, err
}

// Unlock membuka badge yang syaratnya sudah terpenuhi dan mengembalikan yang baru saja terbuka.
func (s *Service) Unlock(ctx context.Context, userID string, stats Stats) ([]Badge, error) {
	keys := Unlocked(stats)
	fresh := []Badge{}
	for _, b := range Badges {
		if !slices.Contains(keys, b.Key) {
			continue
		}
		n, err := s.q.Unlock(ctx, db.UnlockParams{UserID: userID, Key: b.Key})
		if err != nil {
			return nil, err
		}
		if n > 0 {
			fresh = append(fresh, b)
		}
	}
	return fresh, nil
}
