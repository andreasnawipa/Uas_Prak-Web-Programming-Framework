package api

import (
	"io"
	"mime"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/golang-jwt/jwt/v5"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/concepts/reporting"
	"trustguard/backend/internal/concepts/rewards"
	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/syncs"
)

type session struct {
	ID            string `json:"id"`
	Name          string `json:"name"`
	Email         string `json:"email"`
	Role          string `json:"role"`
	Status        string `json:"status"`
	AutoSaveScans bool   `json:"autoSaveScans"`
}

func sessionOf(u accounts.User) session {
	return session{u.ID, u.Name, u.Email, u.Role, u.Status, u.AutoSaveScans}
}

func (s *Server) register(w http.ResponseWriter, r *http.Request) (any, error) {
	if err := s.limits.check("register:"+s.ip(r), 5, time.Hour); err != nil {
		return nil, err
	}
	in, err := body[struct{ Name, Email, Password, ConfirmPassword string }](w, r)
	if err != nil {
		return nil, err
	}
	u, err := s.app.Accounts.Register(r.Context(), in.Name, in.Email, in.Password, in.ConfirmPassword, accounts.RoleUser)
	return map[string]string{"id": u.ID, "name": u.Name, "email": u.Email}, err
}

func (s *Server) login(w http.ResponseWriter, r *http.Request) (any, error) {
	in, err := body[struct{ Email, Password string }](w, r)
	if err != nil {
		return nil, err
	}
	email := strings.ToLower(strings.TrimSpace(in.Email))
	if err := s.limits.check("login:"+s.ip(r)+":"+email, 8, 15*time.Minute); err != nil {
		return nil, err
	}
	if err := s.limits.check("login-email:"+email, 30, 15*time.Minute); err != nil {
		return nil, err
	}
	u, err := s.app.Accounts.Authenticate(r.Context(), email, in.Password)
	if err != nil {
		return nil, err
	}
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.RegisteredClaims{Subject: u.ID,
		IssuedAt: jwt.NewNumericDate(time.Now()), ExpiresAt: jwt.NewNumericDate(time.Now().Add(sessionTTL))}).SignedString(s.cfg.JWTSecret)
	if err != nil {
		return nil, err
	}
	s.setCookie(w, token, int(sessionTTL.Seconds()))
	return sessionOf(u), nil
}

func (s *Server) logout(w http.ResponseWriter, _ *http.Request) (any, error) {
	s.setCookie(w, "", -1)
	return map[string]bool{"loggedOut": true}, nil
}

func (s *Server) userRoutes(r chi.Router) {
	r.Get("/auth/me", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) { return sessionOf(current(r)), nil }))

	r.Get("/dashboard/overview", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return s.app.Overview(r.Context(), current(r).ID)
	}))
	r.Get("/dashboard/activity", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		q := newQuery(r)
		days := q.number("days", 14, 7, 30)
		q.c.Require(days == 7 || days == 14 || days == 30, "days", "days harus 7, 14, atau 30")
		if err := q.c.Err(); err != nil {
			return nil, err
		}
		return s.app.Activity(r.Context(), current(r).ID, days)
	}))

	r.Post("/scan", created(s.saveScan))
	r.Post("/scan/analyze", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		if err := s.limits.check("analyze:"+current(r).ID, 60, time.Minute); err != nil {
			return nil, err
		}
		in, err := body[struct{ Text string }](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.Scanning.Text(r.Context(), in.Text)
	}))
	r.Post("/scan/file", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		if err := s.limits.check("file:"+current(r).ID, 30, time.Minute); err != nil {
			return nil, err
		}
		in, err := body[scanning.FileContent](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.AssessFile(r.Context(), in)
	}))
	r.Get("/scan/history", ok(s.history))
	r.Get("/scan/history/{id}", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return s.app.ScanDetail(r.Context(), current(r).ID, chi.URLParam(r, "id"))
	}))
	r.Delete("/scan/history/{id}", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return map[string]bool{"deleted": true}, s.app.Scanning.Delete(r.Context(), current(r).ID, chi.URLParam(r, "id"))
	}))
	r.Post("/url-check", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		if err := s.limits.check("url:"+current(r).ID, 30, time.Minute); err != nil {
			return nil, err
		}
		in, err := body[struct{ URL string }](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.CheckURL(r.Context(), strings.TrimSpace(in.URL))
	}))

	r.Get("/categories", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) { return s.app.ActiveCategories(r.Context()) }))
	r.Get("/challenges", ok(s.challenges))
	r.Get("/challenges/attempts", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		q := newQuery(r)
		p := q.page()
		if err := q.c.Err(); err != nil {
			return nil, err
		}
		return s.app.Attempts(r.Context(), current(r).ID, p)
	}))
	r.Post("/challenges/attempts", created(func(w http.ResponseWriter, r *http.Request) (any, error) {
		if err := s.limits.check("attempt:"+current(r).ID, 60, time.Minute); err != nil {
			return nil, err
		}
		in, err := body[struct{ ScenarioID, OptionID string }](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.AnswerChallenge(r.Context(), current(r).ID, in.ScenarioID, in.OptionID)
	}))

	r.Get("/reports", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		f, err := reportFilter(r)
		if err != nil {
			return nil, err
		}
		f.Owner = current(r).ID
		return s.app.Reports(r.Context(), f, false)
	}))
	r.Post("/reports", created(s.createReport))
	r.Get("/reports/{id}", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return s.app.ReportDetail(r.Context(), current(r).ID, chi.URLParam(r, "id"), false)
	}))
	r.Get("/reports/{id}/evidence", s.evidence)

	r.Get("/profile", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		u := current(r)
		xp, err := s.app.Rewards.AddXP(r.Context(), u.ID, 0)
		return struct {
			accounts.User
			Progress rewards.Progress `json:"progress"`
			XP       int              `json:"xp"`
		}{u, rewards.LevelProgress(xp), xp}, err
	}))
	r.Patch("/profile", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := body[struct {
			Name          *string
			AutoSaveScans *bool
		}](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.Accounts.UpdateProfile(r.Context(), current(r).ID, in.Name, in.AutoSaveScans)
	}))
	r.Post("/profile/password", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		if err := s.limits.check("pwd:"+current(r).ID, 5, 15*time.Minute); err != nil {
			return nil, err
		}
		in, err := body[struct{ CurrentPassword, NewPassword, ConfirmPassword string }](w, r)
		if err != nil {
			return nil, err
		}
		return map[string]bool{"changed": true}, s.app.Accounts.ChangePassword(r.Context(), current(r).ID, in.CurrentPassword, in.NewPassword, in.ConfirmPassword)
	}))

	r.Get("/achievements", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		return s.app.Achievements(r.Context(), current(r).ID)
	}))
	r.Get("/safety-guides/progress", ok(func(_ http.ResponseWriter, r *http.Request) (any, error) {
		progress, claimed, err := s.app.Guides.Progress(r.Context(), current(r).ID)
		return map[string]any{"progress": progress, "xpClaimed": claimed}, err
	}))
	r.Put("/safety-guides/progress", ok(func(w http.ResponseWriter, r *http.Request) (any, error) {
		if err := s.limits.check("guide:"+current(r).ID, 120, time.Minute); err != nil {
			return nil, err
		}
		in, err := body[struct {
			GuideID, ItemID string
			Checked         bool
		}](w, r)
		if err != nil {
			return nil, err
		}
		return s.app.SetGuideItem(r.Context(), current(r).ID, in.GuideID, in.ItemID, in.Checked)
	}))
}

func (s *Server) saveScan(w http.ResponseWriter, r *http.Request) (any, error) {
	if err := s.limits.check("scan:"+current(r).ID, 30, time.Minute); err != nil {
		return nil, err
	}
	in, err := body[struct {
		Title, Text string
		SaveRawText bool
	}](w, r)
	if err != nil {
		return nil, err
	}
	return s.app.SaveScan(r.Context(), current(r).ID, syncs.SaveScanInput{Title: strings.TrimSpace(in.Title), Text: in.Text, SaveRawText: in.SaveRawText})
}

func (s *Server) history(_ http.ResponseWriter, r *http.Request) (any, error) {
	q := newQuery(r)
	f := scanning.Filter{Q: q.text("q", 100), Risk: q.enum("risk", scanning.Levels),
		Sort: q.enum("sort", []string{"newest", "oldest", "score_desc", "score_asc"}), Page: q.page()}
	if f.Sort == "" {
		f.Sort = "newest"
	}
	day := func(key string, add time.Duration) *time.Time {
		v := q.v.Get(key)
		if v == "" {
			return nil
		}
		t, err := s.app.Clock.StartOfDay(v)
		q.c.Require(err == nil, key, "Format tanggal harus YYYY-MM-DD")
		t = t.Add(add)
		return &t
	}
	f.From, f.To = day("from", 0), day("to", 24*time.Hour-time.Microsecond)
	if err := q.c.Err(); err != nil {
		return nil, err
	}
	return s.app.History(r.Context(), current(r).ID, f)
}

func (s *Server) challenges(_ http.ResponseWriter, r *http.Request) (any, error) {
	q := newQuery(r)
	category, difficulty := q.text("category", 40), q.enum("difficulty", practice.Difficulties)
	random := q.number("random", 0, 1, 50)
	if err := q.c.Err(); err != nil {
		return nil, err
	}
	scenarios, err := s.app.Challenges(r.Context(), current(r).ID, category, difficulty, random)
	if err != nil {
		return nil, err
	}
	cats, err := s.app.ActiveCategories(r.Context())
	return map[string]any{"scenarios": scenarios, "categories": cats}, err
}

func reportFilter(r *http.Request) (reporting.Filter, error) {
	q := newQuery(r)
	f := reporting.Filter{Status: q.enum("status", reporting.Statuses), Category: q.text("category", 40), Q: q.text("q", 100), Page: q.page()}
	return f, q.c.Err()
}

func (s *Server) createReport(w http.ResponseWriter, r *http.Request) (any, error) {
	if err := s.limits.check("report:"+current(r).ID, 5, 10*time.Minute); err != nil {
		return nil, err
	}
	r.Body = http.MaxBytesReader(w, r.Body, reporting.MaxEvidenceBytes+300_000)
	if err := r.ParseMultipartForm(reporting.MaxEvidenceBytes + 300_000); err != nil {
		if strings.Contains(err.Error(), "too large") {
			return nil, platform.Fail(413, "PAYLOAD_TOO_LARGE", "Ukuran total permintaan terlalu besar (bukti maksimal 3 MB).")
		}
		return nil, platform.Fail(400, "INVALID_FORM", "Form tidak valid.")
	}
	d := reporting.Draft{UserID: current(r).ID, CategoryID: r.FormValue("categoryId"), Title: r.FormValue("title"),
		Description: r.FormValue("description"), IncidentDate: r.FormValue("incidentDate")}
	if file, header, err := r.FormFile("evidence"); err == nil {
		defer file.Close()
		data, err := io.ReadAll(file)
		if err != nil {
			return nil, err
		}
		d.File, d.FileName = data, header.Filename
	}
	return s.app.SubmitReport(r.Context(), d)
}

// evidence: hanya pemilik atau admin; disajikan sebagai attachment.
func (s *Server) evidence(w http.ResponseWriter, r *http.Request) {
	u := current(r)
	report, data, err := s.app.Evidence(r.Context(), u.ID, u.Role == accounts.RoleAdmin, chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, err)
		return
	}
	kind := "application/octet-stream"
	if report.EvidenceMime != nil {
		kind = *report.EvidenceMime
	}
	name := "bukti"
	if report.EvidenceName != nil {
		name = *report.EvidenceName
	}
	disposition := mime.FormatMediaType("attachment", map[string]string{"filename": name})
	if disposition == "" {
		disposition = "attachment; filename*=UTF-8''" + url.PathEscape(name)
	}
	w.Header().Set("Content-Type", kind)
	w.Header().Set("Content-Disposition", disposition)
	w.Header().Set("Cache-Control", "private, no-store")
	_, _ = w.Write(data)
}
