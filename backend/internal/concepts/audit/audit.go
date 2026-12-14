// Package audit mencatat tindakan admin.
package audit

import (
	"context"
	"encoding/json"

	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/audit/db"
	"trustguard/backend/internal/platform"
)

type Entry = db.AdminLog

type Service struct{ q *db.Queries }

func New(pool *pgxpool.Pool) *Service { return &Service{db.New(pool)} }

// Record requires: admin, aksi, dan jenis objek terisi.
func (s *Service) Record(ctx context.Context, adminID, ip, action, targetType, targetID string, details map[string]any) error {
	c := platform.Check{}
	c.Require(adminID != "", "adminId", "Wajib diisi")
	c.Length("action", action, 1, 60)
	c.Length("targetType", targetType, 1, 40)
	if err := c.Err(); err != nil {
		return err
	}
	raw, err := json.Marshal(details)
	if err != nil {
		return err
	}
	if len(ip) > 64 {
		ip = ip[:64]
	}
	return s.q.Record(ctx, db.RecordParams{ID: platform.NewID(), AdminID: adminID, Action: action, TargetType: targetType,
		TargetID: platform.Optional(targetID), Details: raw, IpAddress: platform.Optional(ip)})
}

func (s *Service) List(ctx context.Context, action, q string, matchAdmins []string, p platform.Page) ([]Entry, int64, error) {
	if matchAdmins == nil {
		matchAdmins = []string{}
	}
	a, like := platform.Optional(action), platform.Like(q)
	items, err := s.q.List(ctx, db.ListParams{Action: a, Q: like, MatchAdmins: matchAdmins, Lim: p.Limit(), Off: p.Offset()})
	if err != nil {
		return nil, 0, err
	}
	total, err := s.q.Count(ctx, db.CountParams{Action: a, Q: like, MatchAdmins: matchAdmins})
	return items, total, err
}

func (s *Service) Actions(ctx context.Context) ([]string, error) { return s.q.Actions(ctx) }
