package categories_test

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/categories"
	"trustguard/backend/internal/testdb"
)

var ctx = context.Background()

func TestSlug(t *testing.T) {
	for in, want := range map[string]string{"Hadiah dan Undian": "hadiah-dan-undian", "  Phishing!! ": "phishing", "###": "kategori"} {
		if got := categories.Slug(in); got != want {
			t.Errorf("Slug(%q) = %q, want %q", in, got, want)
		}
	}
}

func setup(t *testing.T) (*categories.Service, categories.Category) {
	s := categories.New(testdb.Open(t))
	c, err := s.Create(ctx, categories.Input{Name: "Phishing"})
	if err != nil {
		t.Fatal(err)
	}
	return s, c
}

func TestCreateRejectsShortName(t *testing.T) {
	s, _ := setup(t)
	if _, err := s.Create(ctx, categories.Input{Name: "a"}); err == nil {
		t.Fatal("nama pendek harus ditolak")
	}
}

func TestCreateKeepsSlugUnique(t *testing.T) {
	s, _ := setup(t)
	c, err := s.Create(ctx, categories.Input{Name: "Phishing!"})
	if err != nil || c.Slug != "phishing-2" {
		t.Fatal(c.Slug, err)
	}
}

func TestToggleKeepsName(t *testing.T) {
	s, c := setup(t)
	off := false
	got, err := s.Update(ctx, c.ID, categories.Input{IsActive: &off})
	if err != nil || got.IsActive || got.Name != "Phishing" {
		t.Fatal(got, err)
	}
}

func TestDeleteRemoves(t *testing.T) {
	s, c := setup(t)
	if err := s.Delete(ctx, c.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Get(ctx, c.ID); err == nil {
		t.Fatal("kategori masih ada")
	}
}
