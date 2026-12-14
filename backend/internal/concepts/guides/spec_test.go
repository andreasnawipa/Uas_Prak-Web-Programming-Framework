package guides_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/guides"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := guides.New(testdb.Open(t))
	cases := map[string]func() bool{
		"Set/requires_known_guide": func() bool { _, _, err := s.Set(ctx, "u", "tidak-ada", "x", true); return err != nil },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
