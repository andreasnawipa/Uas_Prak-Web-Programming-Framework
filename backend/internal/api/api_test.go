package api_test

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"strings"
	"testing"

	"trustguard/backend/internal/api"
	"trustguard/backend/internal/integrations/safebrowsing"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/syncs"
	"trustguard/backend/internal/testdb"
)

const (
	origin   = "http://localhost:3000"
	password = "Rahasia123"
	admin    = "admin@example.test"
)

type client struct {
	t    *testing.T
	base string
	http *http.Client
}

type reply struct {
	Status int
	Data   json.RawMessage
	Error  struct{ Code string }
	raw    []byte
	header http.Header
}

func server(t *testing.T) string {
	pool := testdb.Open(t)
	app := syncs.New(pool, t.TempDir(), platform.Clock{}, safebrowsing.Client{})
	if err := app.Seed(context.Background(), admin, password); err != nil {
		t.Fatal(err)
	}
	s := httptest.NewServer(api.New(app, api.Config{JWTSecret: []byte(strings.Repeat("k", 32)), FrontendOrigin: origin}, pool.Ping))
	t.Cleanup(s.Close)
	return s.URL
}

func anonymous(t *testing.T, base string) client {
	jar, _ := cookiejar.New(nil)
	return client{t, base, &http.Client{Jar: jar}}
}

func login(t *testing.T, base, email string) client {
	c := anonymous(t, base)
	if r := c.send("POST", "/auth/login", map[string]any{"email": email, "password": password}); r.Status != 200 {
		t.Fatal("login gagal", r.Status)
	}
	return c
}

func user(t *testing.T, base, email string) client {
	c := anonymous(t, base)
	if r := c.send("POST", "/register", map[string]any{"name": "Pengguna", "email": email, "password": password, "confirmPassword": password}); r.Status != 201 {
		t.Fatal("daftar gagal", r.Status, r.Error.Code)
	}
	return login(t, base, email)
}

func (c client) do(req *http.Request) reply {
	res, err := c.http.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	var buf bytes.Buffer
	_, _ = buf.ReadFrom(res.Body)
	r := reply{Status: res.StatusCode, raw: buf.Bytes(), header: res.Header}
	_ = json.Unmarshal(buf.Bytes(), &r)
	r.Status = res.StatusCode
	return r
}

func (c client) send(method, path string, body any) reply {
	b, _ := json.Marshal(body)
	req, _ := http.NewRequest(method, c.base+"/api/v1"+path, bytes.NewReader(b))
	return c.do(req)
}

func (c client) get(path string) reply { return c.send("GET", path, nil) }

func into[T any](t *testing.T, r reply) T {
	var v T
	if err := json.Unmarshal(r.Data, &v); err != nil {
		t.Fatal(err, string(r.raw))
	}
	return v
}

func want(t *testing.T, r reply, status int) {
	t.Helper()
	if r.Status != status {
		t.Fatalf("status %d, ingin %d: %s", r.Status, status, r.raw)
	}
}

type id struct{ ID string }

const scam = "SEGERA kirim kode OTP 482913 Anda atau rekening diblokir, klik http://bit.ly/x. Hubungi 081234567890."

func TestHealthAndSecurityHeaders(t *testing.T) {
	base := server(t)
	res, err := http.Get(base + "/healthz")
	if err != nil || res.StatusCode != 200 || res.Header.Get("X-Content-Type-Options") != "nosniff" {
		t.Fatal(res, err)
	}
}

func TestAuthAndAuthorization(t *testing.T) {
	base := server(t)
	anon := anonymous(t, base)
	want(t, anon.get("/dashboard/overview"), 401)
	want(t, anon.get("/admin/users"), 401)
	u := user(t, base, "a@example.test")
	want(t, u.get("/admin/users"), 403)
	want(t, login(t, base, admin).get("/admin/users"), 200)
	want(t, u.send("POST", "/auth/logout", nil), 200)
	want(t, u.get("/auth/me"), 401)
}

func TestForeignOriginRejected(t *testing.T) {
	base := server(t)
	u := user(t, base, "a@example.test")
	req, _ := http.NewRequest("POST", base+"/api/v1/url-check", strings.NewReader(`{"url":"https://example.com"}`))
	req.Header.Set("Origin", "https://jahat.example")
	want(t, u.do(req), 403)
}

func TestLoginRateLimit(t *testing.T) {
	c := anonymous(t, server(t))
	var last reply
	for range 9 {
		last = c.send("POST", "/auth/login", map[string]any{"email": "x@example.test", "password": "salah1234"})
	}
	want(t, last, 429)
}

func TestSuspendTakesEffectImmediately(t *testing.T) {
	base := server(t)
	u, a := user(t, base, "a@example.test"), login(t, base, admin)
	me := into[id](t, u.get("/auth/me"))
	want(t, a.send("PATCH", "/admin/users/"+me.ID, map[string]any{"status": "SUSPENDED"}), 200)
	want(t, u.get("/auth/me"), 401)
	logs := a.get("/admin/logs")
	if !strings.Contains(string(logs.raw), "USER_STATUS_CHANGED") {
		t.Fatal(string(logs.raw))
	}
}

func TestScannerSavesRedactedTextPrivately(t *testing.T) {
	base := server(t)
	a, b := user(t, base, "a@example.test"), user(t, base, "b@example.test")
	// Skor dari klien diabaikan; server menghitung sendiri.
	r := a.send("POST", "/scan", map[string]any{"text": scam, "saveRawText": true, "riskScore": 0})
	want(t, r, 201)
	saved := into[struct {
		ID, RiskLevel string
		RiskScore     int
	}](t, r)
	if saved.RiskLevel != "HIGH" || saved.RiskScore == 0 {
		t.Fatal(saved)
	}
	detail := a.get("/scan/history/" + saved.ID)
	want(t, detail, 200)
	if strings.Contains(string(detail.raw), "482913") {
		t.Fatal("kode OTP tidak disamarkan")
	}
	want(t, b.get("/scan/history/"+saved.ID), 404)
	want(t, b.send("DELETE", "/scan/history/"+saved.ID, nil), 404)
	want(t, a.send("DELETE", "/scan/history/"+saved.ID, nil), 200)
}

func TestScannerValidationAndFile(t *testing.T) {
	u := user(t, server(t), "a@example.test")
	want(t, u.send("POST", "/scan/analyze", map[string]any{"text": "  "}), 422)
	r := u.send("POST", "/scan/file", map[string]any{"text": scam, "complete": true,
		"links": []map[string]string{{"url": "http://bank-palsu.xyz/login", "label": "www.bca.co.id"}}})
	want(t, r, 200)
	got := into[struct{ Verdict string }](t, r)
	if got.Verdict != "DANGEROUS" {
		t.Fatal(string(r.raw))
	}
}

func TestURLChecker(t *testing.T) {
	base := server(t)
	u := user(t, base, "a@example.test")
	r := u.send("POST", "/url-check", map[string]any{"url": "http://192.168.1.1/login"})
	want(t, r, 200)
	got := into[struct {
		Analysis   struct{ RiskScore int }
		Reputation struct{ Status string }
	}](t, r)
	if got.Analysis.RiskScore == 0 || got.Reputation.Status != "skipped" {
		t.Fatal(string(r.raw))
	}
	want(t, u.send("POST", "/url-check", map[string]any{"url": ""}), 422)
	want(t, anonymous(t, base).send("POST", "/url-check", map[string]any{"url": "https://example.com"}), 401)
}

func TestChallengeHidesKeyAndRewardsOnce(t *testing.T) {
	base := server(t)
	u := user(t, base, "a@example.test")
	list := u.get("/challenges")
	want(t, list, 200)
	for _, secret := range []string{"isCorrect", "feedback", "explanation"} {
		if strings.Contains(string(list.raw), secret) {
			t.Fatal("kunci jawaban bocor:", secret)
		}
	}
	data := into[struct {
		Scenarios []struct {
			ID      string
			Options []id
		}
	}](t, list)
	sc := data.Scenarios[0]
	var correct string
	xp := 0
	for round := range 2 {
		for _, o := range sc.Options {
			r := u.send("POST", "/challenges/attempts", map[string]any{"scenarioId": sc.ID, "optionId": o.ID})
			want(t, r, 201)
			got := into[struct {
				CorrectOptionID string
				XPAwarded       int
			}](t, r)
			correct, xp = got.CorrectOptionID, xp+got.XPAwarded
		}
		if round == 0 && (correct == "" || xp == 0) {
			t.Fatal("jawaban benar pertama harus memberi XP")
		}
	}
	profile := into[struct{ XP int }](t, u.get("/profile"))
	if profile.XP != xp {
		t.Fatal(profile.XP, xp)
	}
	want(t, u.send("POST", "/challenges/attempts", map[string]any{"scenarioId": sc.ID, "optionId": "asing"}), 422)
}

func (c client) report(category string, evidence []byte) reply {
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for k, v := range map[string]string{"categoryId": category, "title": "Penipuan undian", "description": "Saya diminta mentransfer biaya admin.", "incidentDate": "2026-01-10"} {
		_ = w.WriteField(k, v)
	}
	f, _ := w.CreateFormFile("evidence", "bukti.pdf")
	_, _ = f.Write(evidence)
	_ = w.Close()
	req, _ := http.NewRequest("POST", c.base+"/api/v1/reports", &buf)
	req.Header.Set("Content-Type", w.FormDataContentType())
	return c.do(req)
}

func TestReportEvidenceAccess(t *testing.T) {
	base := server(t)
	a, b, adm := user(t, base, "a@example.test"), user(t, base, "b@example.test"), login(t, base, admin)
	cats := into[[]id](t, a.get("/categories"))
	want(t, a.report(cats[0].ID, []byte("<script>alert(1)</script>")), 422)
	r := a.report(cats[0].ID, []byte("%PDF-1.7 bukti"))
	want(t, r, 201)
	made := into[struct{ Report id }](t, r).Report
	path := "/reports/" + made.ID
	want(t, b.get(path), 404)
	want(t, b.get(path+"/evidence"), 404)
	file := a.get(path + "/evidence")
	want(t, file, 200)
	if !strings.HasPrefix(file.header.Get("Content-Disposition"), "attachment") {
		t.Fatal(file.header)
	}
	want(t, adm.get(path+"/evidence"), 200)
	want(t, a.send("PATCH", "/admin/reports/"+made.ID, map[string]any{"status": "VERIFIED"}), 403)
	want(t, adm.send("PATCH", "/admin/reports/"+made.ID, map[string]any{"status": "VERIFIED", "adminNote": "Sudah dicek"}), 200)
	if !strings.Contains(string(a.get(path).raw), `"VERIFIED"`) {
		t.Fatal("status tidak berubah")
	}
}

func TestAdminManagesRulesAndCategories(t *testing.T) {
	a := login(t, server(t), admin)
	rule := map[string]any{"name": "Kata uji", "category": "URGENCY", "type": "KEYWORD", "pattern": "kilat", "severity": "LOW", "weight": 5, "explanation": "Kata untuk pengujian."}
	r := a.send("POST", "/admin/rules", rule)
	want(t, r, 201)
	made := into[id](t, r)
	want(t, a.send("PATCH", "/admin/rules/"+made.ID, map[string]any{"isActive": false}), 200)
	want(t, a.send("PATCH", "/admin/rules/"+made.ID, map[string]any{"weight": 9}), 422)
	want(t, a.send("DELETE", "/admin/rules/"+made.ID, nil), 200)

	cats := into[[]struct {
		ID    string
		Count struct{ Scenarios int } `json:"_count"`
	}](t, a.get("/admin/categories"))
	if len(cats) != 8 {
		t.Fatal("kategori seed:", len(cats))
	}
	for _, c := range cats {
		if c.Count.Scenarios > 0 {
			want(t, a.send("DELETE", "/admin/categories/"+c.ID, nil), 409)
			break
		}
	}
	for _, p := range []string{"/admin/overview", "/admin/challenges", "/dashboard/overview", "/dashboard/activity?days=30", "/achievements", "/safety-guides/progress", "/challenges/attempts", "/reports", "/scan/history?risk=HIGH&from=2026-01-01&sort=score_desc"} {
		want(t, a.get(p), 200)
	}
}
