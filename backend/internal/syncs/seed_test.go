package syncs_test

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/integrations/safebrowsing"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/syncs"
	"trustguard/backend/internal/testdb"
)

func TestSeedDemoCanRunTwiceAndFillsViews(t *testing.T) {
	ctx := context.Background()
	app := syncs.New(testdb.Open(t), t.TempDir(), platform.Clock{}, safebrowsing.Client{})
	if err := app.Seed(ctx, "admin@example.test", "Rahasia123"); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := app.SeedDemo(ctx, "Rahasia123"); err != nil {
			t.Fatal(err)
		}
	}
	if n, err := app.Accounts.Total(ctx, "USER", ""); err != nil || n != 1 {
		t.Fatal(n, err)
	}

	ids, err := app.Accounts.SearchIDs(ctx, "sari")
	if err != nil || len(ids) != 1 {
		t.Fatal(ids, err)
	}
	sari, page := ids[0], platform.Page{Number: 1, Size: 10}
	history, err := app.History(ctx, sari, scanning.Filter{Page: page})
	if err != nil || len(history.Items) != 1 {
		t.Fatal(history, err)
	}
	if _, err := app.Overview(ctx, sari); err != nil {
		t.Fatal(err)
	}
	if _, err := app.Activity(ctx, sari, 7); err != nil {
		t.Fatal(err)
	}
	if _, err := app.Achievements(ctx, sari); err != nil {
		t.Fatal(err)
	}
	list, err := app.Challenges(ctx, sari, "", "", 3)
	if err != nil || len(list) != 3 {
		t.Fatal(len(list), err)
	}
	if _, err := app.AnswerChallenge(ctx, sari, list[0].ID, list[0].Options[0].ID); err != nil {
		t.Fatal(err)
	}
	if got, err := app.Attempts(ctx, sari, page); err != nil || len(got.Items) != 1 {
		t.Fatal(got, err)
	}
}
