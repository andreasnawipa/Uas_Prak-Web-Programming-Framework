package rewards_test

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/rewards"
	"trustguard/backend/internal/testdb"
)

func TestXPAccumulatesAndBadgeUnlocksOnce(t *testing.T) {
	ctx, s := context.Background(), rewards.New(testdb.Open(t))
	for _, amount := range []int{5, -100, 10} {
		if _, err := s.AddXP(ctx, "u1", amount); err != nil {
			t.Fatal(err)
		}
	}
	xp, err := s.XPByUsers(ctx, []string{"u1"})
	if err != nil || xp["u1"] != 15 {
		t.Fatal(xp, err)
	}
	first, err := s.Unlock(ctx, "u1", rewards.Stats{Scans: 1})
	if err != nil || len(first) != 1 {
		t.Fatal(first, err)
	}
	again, err := s.Unlock(ctx, "u1", rewards.Stats{Scans: 1})
	if err != nil || len(again) != 0 {
		t.Fatal(again, err)
	}
	got, err := s.Achievements(ctx, "u1")
	if err != nil || len(got) != 1 {
		t.Fatal(got, err)
	}
}
