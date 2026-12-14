package accounts_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := accounts.New(testdb.Open(t))
	u, err := s.Register(ctx, "Budi", "budi@contoh.id", "Rahasia123", "Rahasia123", accounts.RoleUser)
	if err != nil {
		t.Fatal(err)
	}
	bad, empty, adminRole := "ROOT", "x", accounts.RoleAdmin
	cases := map[string]func() bool{
		"Register/requires_unused_email": func() bool {
			_, err := s.Register(ctx, "Ani", "BUDI@contoh.id", "Rahasia123", "Rahasia123", "USER")
			return err != nil
		},
		"Register/requires_matching_confirmation": func() bool {
			_, err := s.Register(ctx, "Ani", "ani@contoh.id", "Rahasia123", "beda1234", "USER")
			return err != nil
		},
		"Authenticate/requires_correct_password":   func() bool { _, err := s.Authenticate(ctx, u.Email, "salah1234"); return err != nil },
		"UpdateProfile/requires_a_change":          func() bool { _, err := s.UpdateProfile(ctx, u.ID, nil, nil); return err != nil },
		"UpdateProfile/requires_valid_name":        func() bool { _, err := s.UpdateProfile(ctx, u.ID, &empty, nil); return err != nil },
		"ChangePassword/requires_current_password": func() bool { return s.ChangePassword(ctx, u.ID, "salah1234", "Baru12345", "Baru12345") != nil },
		"SetAccess/requires_not_self":              func() bool { _, _, err := s.SetAccess(ctx, u.ID, u.ID, &adminRole, nil); return err != nil },
		"SetAccess/requires_known_role":            func() bool { _, _, err := s.SetAccess(ctx, "admin", u.ID, &bad, nil); return err != nil },
		"SetAccess/effects_grants_admin": func() bool {
			_, after, err := s.SetAccess(ctx, "admin", u.ID, &adminRole, nil)
			return err == nil && after.Role == accounts.RoleAdmin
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
