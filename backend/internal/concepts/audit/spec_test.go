package audit_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/audit"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := audit.New(testdb.Open(t))
	cases := map[string]func() bool{
		"Record/requires_admin":       func() bool { return s.Record(ctx, "", "", "X", "User", "", nil) != nil },
		"Record/requires_action":      func() bool { return s.Record(ctx, "a", "", "", "User", "", nil) != nil },
		"Record/requires_target_type": func() bool { return s.Record(ctx, "a", "", "X", "", "", nil) != nil },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
