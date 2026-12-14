package scanning_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"strings"
	"testing"

	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := scanning.New(testdb.Open(t))
	cases := map[string]func() bool{
		"Save/requires_title_length": func() bool {
			_, err := s.Save(ctx, scanning.NewScan{UserID: "u", Title: strings.Repeat("x", 121)})
			return err != nil
		},
		"Delete/requires_ownership": func() bool { return s.Delete(ctx, "u", "tidak-ada") != nil },
		"CreateRule/requires_known_category": func() bool {
			_, err := s.CreateRule(ctx, scanning.RuleInput{Name: "Aturan", Category: "X"})
			return err != nil
		},
		"UpdateRule/requires_existing_rule": func() bool {
			_, err := s.UpdateRule(ctx, "tidak-ada", scanning.RuleInput{Name: "Aturan", Category: "URGENCY", Type: "KEYWORD", Pattern: "segera", Severity: "LOW", Weight: 5, Explanation: "Mendesak"})
			return err != nil
		},
		"DeleteRule/requires_existing_rule": func() bool { return s.DeleteRule(ctx, "tidak-ada") != nil },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
