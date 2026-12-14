package categories_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/categories"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := categories.New(testdb.Open(t))
	cases := map[string]func() bool{
		"Create/requires_name_length":       func() bool { _, err := s.Create(ctx, categories.Input{Name: "a"}); return err != nil },
		"Update/requires_existing_category": func() bool { _, err := s.Update(ctx, "tidak-ada", categories.Input{Name: "Baru"}); return err != nil },
		"Delete/requires_existing_category": func() bool { return s.Delete(ctx, "tidak-ada") != nil },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
