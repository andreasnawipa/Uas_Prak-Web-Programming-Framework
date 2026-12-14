package guides_test

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/guides"
	"trustguard/backend/internal/seeddata"
	"trustguard/backend/internal/testdb"
)

var ctx = context.Background()

func setup(t *testing.T) (*guides.Service, seeddata.Guide) {
	return guides.New(testdb.Open(t)), seeddata.Guides()[0]
}

func checkAll(t *testing.T, s *guides.Service, g seeddata.Guide) (firsts int) {
	for _, i := range g.Items {
		_, first, err := s.Set(ctx, "u1", g.ID, i.ID, true)
		if err != nil {
			t.Fatal(err)
		}
		if first {
			firsts++
		}
	}
	return
}

func TestTotal(t *testing.T) {
	s, _ := setup(t)
	if s.Total() != len(seeddata.Guides()) {
		t.Fatal(s.Total())
	}
}

func TestUnknownItemRejected(t *testing.T) {
	s, g := setup(t)
	if _, _, err := s.Set(ctx, "u1", g.ID, "tidak-ada", true); err == nil {
		t.Fatal("butir asing harus ditolak")
	}
}

func TestCompletionClaimedOnce(t *testing.T) {
	s, g := setup(t)
	if checkAll(t, s, g) != 1 || checkAll(t, s, g) != 0 {
		t.Fatal("klaim harus sekali saja")
	}
}

func TestUncheck(t *testing.T) {
	s, g := setup(t)
	checkAll(t, s, g)
	complete, _, err := s.Set(ctx, "u1", g.ID, g.Items[0].ID, false)
	if err != nil || complete {
		t.Fatal(complete, err)
	}
}

func TestCompletedCounts(t *testing.T) {
	s, g := setup(t)
	checkAll(t, s, g)
	progress, claimed, err := s.Progress(ctx, "u1")
	if err != nil || s.Completed(progress) != 1 || len(claimed) != 1 {
		t.Fatal(progress, claimed, err)
	}
}
