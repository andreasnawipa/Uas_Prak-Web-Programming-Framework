package api

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/concepts/categories"
	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/syncs"
)

var deleted = map[string]bool{"deleted": true}

func (s *Server) actor(r *http.Request) syncs.Actor {
	return syncs.Actor{ID: current(r).ID, IP: s.ip(r)}
}

// patch membaca body PATCH. toggle benar bila hanya isActive yang dikirim.
func patch[T any](w http.ResponseWriter, r *http.Request) (in T, toggle bool, err error) {
	b, err := readBody(w, r)
	if err != nil {
		return
	}
	var keys map[string]json.RawMessage
	if err = decodeBytes(b, &keys); err != nil {
		return
	}
	_, has := keys["isActive"]
	return in, has && len(keys) == 1, decodeBytes(b, &in)
}

func (s *Server) adminRoutes(r chi.Router) {
	get := func(path string, h func(r *http.Request) (any, error)) {
		r.Get(path, ok(func(_ http.ResponseWriter, r *http.Request) (any, error) { return h(r) }))
	}
	id := func(r *http.Request) string { return chi.URLParam(r, "id") }

	get("/overview", func(r *http.Request) (any, error) { return s.app.AdminOverview(r.Context()) })

	get("/users", func(r *http.Request) (any, error) {
		q := newQuery(r)
		search, role := q.text("q", 100), q.enum("role", []string{accounts.RoleUser, accounts.RoleAdmin})
		status, p := q.enum("status", []string{accounts.Active, accounts.Suspended}), q.page()
		if err := q.c.Err(); err != nil {
			return nil, err
		}
		return s.app.Users(r.Context(), search, role, status, p)
	})
	get("/users/{id}", func(r *http.Request) (any, error) { return s.app.User(r.Context(), id(r)) })
	r.Patch("/users/{id}", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := body[struct{ Role, Status *string }](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.SetUserAccess(r.Context(), s.actor(r), id(r), in.Role, in.Status)
	}))

	get("/reports", func(r *http.Request) (any, error) {
		f, err := reportFilter(r)
		if err != nil {
			return nil, err
		}
		return s.app.Reports(r.Context(), f, true)
	})
	get("/reports/{id}", func(r *http.Request) (any, error) { return s.app.ReportDetail(r.Context(), current(r).ID, id(r), true) })
	r.Patch("/reports/{id}", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := body[struct {
			Status    string
			AdminNote *string
		}](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.ReviewReport(r.Context(), s.actor(r), id(r), in.Status, in.AdminNote)
	}))

	get("/rules", func(r *http.Request) (any, error) {
		q := newQuery(r)
		search, category, active := q.text("q", 100), q.enum("category", scanning.Categories), q.enum("active", []string{"true", "false"})
		if err := q.c.Err(); err != nil {
			return nil, err
		}
		var only *bool
		if active != "" {
			v := active == "true"
			only = &v
		}
		rows, err := s.app.Scanning.Rules(r.Context(), search, category, only)
		return rows, err
	})
	r.Post("/rules", created(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := body[scanning.RuleInput](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.CreateRule(r.Context(), s.actor(r), in)
	}))
	r.Patch("/rules/{id}", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, toggle, err := patch[scanning.RuleInput](w, r)
		if err != nil {
			return nil, err
		}
		if !toggle {
			if err := scanning.CheckRule(&in); err != nil {
				return nil, err
			}
		} else {
			in = scanning.RuleInput{IsActive: in.IsActive}
		}
		return s.app.UpdateRule(r.Context(), s.actor(r), id(r), in)
	}))
	r.Delete("/rules/{id}", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return deleted, s.app.DeleteRule(r.Context(), s.actor(r), id(r))
	}))

	get("/categories", func(r *http.Request) (any, error) { return s.app.AdminCategories(r.Context()) })
	r.Post("/categories", created(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := body[categories.Input](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.SaveCategory(r.Context(), s.actor(r), "", in)
	}))
	r.Patch("/categories/{id}", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, toggle, err := patch[categories.Input](w, r)
		if err != nil {
			return nil, err
		}
		if toggle {
			in = categories.Input{IsActive: in.IsActive}
		} else if in.Name == "" {
			return nil, platform.Check{"name": {"Minimal 2 karakter"}}.Err()
		}
		return s.app.SaveCategory(r.Context(), s.actor(r), id(r), in)
	}))
	r.Delete("/categories/{id}", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return deleted, s.app.DeleteCategory(r.Context(), s.actor(r), id(r))
	}))

	get("/challenges", func(r *http.Request) (any, error) { return s.app.AdminScenarios(r.Context()) })
	save := func(scenarioID func(*http.Request) string) handler {
		return func(w http.ResponseWriter, r *http.Request) (any, error) {
			in, err := body[practice.Input](w, r)
			if err != nil {
				return nil, err
			}
			return s.app.SaveScenario(r.Context(), s.actor(r), scenarioID(r), in)
		}
	}
	r.Post("/challenges", created(save(func(*http.Request) string { return "" })))
	r.Put("/challenges/{id}", ok(save(id)))
	r.Delete("/challenges/{id}", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return deleted, s.app.DeleteScenario(r.Context(), s.actor(r), id(r))
	}))

	get("/logs", func(r *http.Request) (any, error) {
		q := newQuery(r)
		action, search, p := q.text("action", 60), q.text("q", 100), q.page()
		if err := q.c.Err(); err != nil {
			return nil, err
		}
		return s.app.Logs(r.Context(), action, search, p)
	})
}
