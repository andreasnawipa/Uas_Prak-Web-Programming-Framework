package accounts_test

import (
	"context"
	"errors"
	"testing"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/testdb"
)

var ctx = context.Background()

func code(err error) string {
	var e *platform.Error
	if errors.As(err, &e) {
		return e.Code
	}
	return ""
}

func setup(t *testing.T) (*accounts.Service, accounts.User) {
	s := accounts.New(testdb.Open(t))
	u, err := s.Register(ctx, "Sari", "Sari@Example.test", "Rahasia123", "Rahasia123", accounts.RoleUser)
	if err != nil {
		t.Fatal(err)
	}
	return s, u
}

func TestRegisterNormalizesEmailAndHashes(t *testing.T) {
	_, u := setup(t)
	if u.Email != "sari@example.test" || u.PasswordHash == "Rahasia123" || u.Status != accounts.Active {
		t.Fatalf("akun tidak sesuai: %+v", u)
	}
}

func TestRegisterRejectsDuplicateAndWeakPassword(t *testing.T) {
	s, _ := setup(t)
	_, err := s.Register(ctx, "Sari", "sari@example.test", "Rahasia123", "Rahasia123", accounts.RoleUser)
	if code(err) != "EMAIL_TAKEN" {
		t.Fatal(err)
	}
	_, err = s.Register(ctx, "Budi", "budi@example.test", "pendek", "pendek", accounts.RoleUser)
	if code(err) != "VALIDATION_ERROR" {
		t.Fatal(err)
	}
}

func TestAuthenticate(t *testing.T) {
	s, _ := setup(t)
	if _, err := s.Authenticate(ctx, "SARI@example.test", "Rahasia123"); err != nil {
		t.Fatal(err)
	}
	for _, c := range [][2]string{{"sari@example.test", "salah1234"}, {"tidakada@example.test", "Rahasia123"}} {
		if _, err := s.Authenticate(ctx, c[0], c[1]); code(err) != "INVALID_CREDENTIALS" {
			t.Fatal(c, err)
		}
	}
}

func TestSuspendedCannotLoginAndSelfChangeForbidden(t *testing.T) {
	s, u := setup(t)
	suspended := accounts.Suspended
	if _, _, err := s.SetAccess(ctx, u.ID, u.ID, nil, &suspended); code(err) != "SELF_MODIFICATION" {
		t.Fatal(err)
	}
	if _, _, err := s.SetAccess(ctx, "admin-lain", u.ID, nil, &suspended); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Authenticate(ctx, u.Email, "Rahasia123"); code(err) != "INVALID_CREDENTIALS" {
		t.Fatal(err)
	}
}

func TestChangePassword(t *testing.T) {
	s, u := setup(t)
	if err := s.ChangePassword(ctx, u.ID, "salah1234", "Baru12345", "Baru12345"); code(err) != "WRONG_PASSWORD" {
		t.Fatal(err)
	}
	if err := s.ChangePassword(ctx, u.ID, "Rahasia123", "Baru12345", "Baru12345"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Authenticate(ctx, u.Email, "Baru12345"); err != nil {
		t.Fatal(err)
	}
}

func TestSearchEscapesWildcards(t *testing.T) {
	s, _ := setup(t)
	items, total, err := s.List(ctx, "%", "", "", platform.Page{Number: 1, Size: 10})
	if err != nil || total != 0 || len(items) != 0 {
		t.Fatal(total, err)
	}
}
