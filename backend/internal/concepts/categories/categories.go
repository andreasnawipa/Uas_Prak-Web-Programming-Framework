// Package categories mengelola kategori penipuan.
package categories

import (
	"context"
	"fmt"
	"regexp"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"

	"trustguard/backend/internal/concepts/categories/db"
	"trustguard/backend/internal/platform"
)

type Category = db.ScamCategory

type Input struct {
	Slug        string `json:"-"` // hanya diisi oleh seed
	Name        string `json:"name"`
	Description string `json:"description"`
	IsActive    *bool  `json:"isActive"`
}

type Service struct{ q *db.Queries }

func New(pool *pgxpool.Pool) *Service { return &Service{db.New(pool)} }

var (
	nonSlug = regexp.MustCompile(`[^a-z0-9\s_-]`)
	gaps    = regexp.MustCompile(`[\s_-]+`)
)

// Slug membuat bentuk nama yang aman untuk dipakai sebagai pengenal.
func Slug(name string) string {
	s := strings.Trim(gaps.ReplaceAllString(nonSlug.ReplaceAllString(strings.ToLower(name), ""), "-"), "-")
	if len(s) > 60 {
		s = s[:60]
	}
	if s == "" {
		return "kategori"
	}
	return s
}

func (in *Input) check() error {
	in.Name, in.Description = strings.TrimSpace(in.Name), strings.TrimSpace(in.Description)
	c := platform.Check{}
	c.Length("name", in.Name, 2, 100)
	c.Length("description", in.Description, 0, 300)
	return c.Err()
}

func (in Input) active() bool { return in.IsActive == nil || *in.IsActive }

func (s *Service) List(ctx context.Context) ([]Category, error) { return s.q.List(ctx) }

func (s *Service) Get(ctx context.Context, id string) (Category, error) {
	c, err := s.q.Get(ctx, id)
	return c, platform.DB(err, "Kategori")
}

// Create requires: nama 2-100 karakter. Slug dibuat unik.
func (s *Service) Create(ctx context.Context, in Input) (Category, error) {
	if err := in.check(); err != nil {
		return Category{}, err
	}
	base := Slug(in.Name)
	if in.Slug != "" {
		base = in.Slug
	}
	slug := base
	for i := 2; ; i++ {
		exists, err := s.q.SlugExists(ctx, slug)
		if err != nil {
			return Category{}, err
		}
		if !exists {
			break
		}
		slug = fmt.Sprintf("%s-%d", base, i)
	}
	c, err := s.q.Create(ctx, db.CreateParams{ID: platform.NewID(), Slug: slug, Name: in.Name, Description: platform.Optional(in.Description), IsActive: in.active()})
	return c, platform.DB(err, "Kategori")
}

// Update dengan nama kosong hanya mengubah status aktif.
func (s *Service) Update(ctx context.Context, id string, in Input) (Category, error) {
	old, err := s.Get(ctx, id)
	if err != nil {
		return old, err
	}
	p := db.UpdateParams{ID: id, Name: old.Name, Description: old.Description, IsActive: old.IsActive}
	if in.Name != "" {
		if err := in.check(); err != nil {
			return old, err
		}
		p.Name, p.Description = in.Name, platform.Optional(in.Description)
	}
	if in.IsActive != nil {
		p.IsActive = *in.IsActive
	}
	c, err := s.q.Update(ctx, p)
	return c, platform.DB(err, "Kategori")
}

// Delete requires: kategori ada.
func (s *Service) Delete(ctx context.Context, id string) error {
	if _, err := s.Get(ctx, id); err != nil {
		return err
	}
	return platform.DB(s.q.Delete(ctx, id), "Kategori")
}
