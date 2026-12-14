package rewards_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/rewards"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := rewards.New(testdb.Open(t))
	cases := map[string]func() bool{
		"AddXP/requires_non_negative_amount": func() bool { xp, err := s.AddXP(ctx, "u", -5); return err == nil && xp == 0 },
		"Unlock/requires_target_reached":     func() bool { b, err := s.Unlock(ctx, "u", rewards.Stats{}); return err == nil && len(b) == 0 },
		"Unlock/effects_badge_only_once": func() bool {
			first, err1 := s.Unlock(ctx, "v", rewards.Stats{Scans: 10})
			again, err2 := s.Unlock(ctx, "v", rewards.Stats{Scans: 10})
			return err1 == nil && err2 == nil && len(first) > 0 && len(again) == 0
		},
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
