package api_test

import (
	"strings"
	"testing"
)

// Melengkapi api_test.go: minimal dua tes integrasi per fitur utama, ditambah pemeriksaan role.

func TestUserCannotReviewReports(t *testing.T) {
	base := server(t)
	u, adm := user(t, base, "a@example.test"), login(t, base, admin)
	cats := into[[]id](t, u.get("/categories"))
	r := u.report(cats[0].ID, []byte("%PDF-1.7 bukti"))
	want(t, r, 201)
	path := "/admin/reports/" + into[struct{ Report id }](t, r).Report.ID
	want(t, u.get("/admin/reports"), 403)
	want(t, u.send("PATCH", path, map[string]any{"status": "VERIFIED"}), 403)
	want(t, adm.get(path), 200)
	want(t, adm.send("PATCH", path, map[string]any{"status": "UNDER_REVIEW"}), 200)
}

func TestURLCheckerFlagsLookalikeAndRejectsLongInput(t *testing.T) {
	u := user(t, server(t), "a@example.test")
	r := u.send("POST", "/url-check", map[string]any{"url": "http://bit.ly/abc"})
	want(t, r, 200)
	if got := into[struct{ Analysis struct{ RiskScore int } }](t, r); got.Analysis.RiskScore == 0 {
		t.Fatal(string(r.raw))
	}
	want(t, u.send("POST", "/url-check", map[string]any{"url": "https://" + strings.Repeat("a", 5000) + ".com"}), 422)
	want(t, u.get("/scan/history/"+strings.Repeat("x", 100)), 404)
}

func TestChallengeManagedByAdmin(t *testing.T) {
	base := server(t)
	a, u := login(t, base, admin), user(t, base, "a@example.test")
	cats := into[[]id](t, u.get("/categories"))
	in := map[string]any{"title": "Skenario uji", "description": "Anda diminta mengirim uang lewat SMS.", "categoryId": cats[0].ID,
		"difficulty": "EASY", "explanation": "Undian resmi tidak meminta biaya.",
		"options": []map[string]any{{"text": "Abaikan", "isCorrect": true}, {"text": "Transfer"}}}
	want(t, u.send("POST", "/admin/challenges", in), 403)
	r := a.send("POST", "/admin/challenges", in)
	want(t, r, 201)
	made := into[id](t, r)
	in["title"] = "Skenario diubah"
	want(t, a.send("PUT", "/admin/challenges/"+made.ID, in), 200)
	want(t, a.send("DELETE", "/admin/challenges/"+made.ID, nil), 200)
	want(t, a.send("DELETE", "/admin/challenges/"+made.ID, nil), 404)
	want(t, u.get("/challenges/attempts"), 200)
}

func TestProfileGuidesAndCategoryLifecycle(t *testing.T) {
	base := server(t)
	a, u := login(t, base, admin), user(t, base, "a@example.test")
	want(t, u.send("PATCH", "/profile", map[string]any{"name": "Nama Baru", "autoSaveScans": true}), 200)
	want(t, u.send("POST", "/profile/password", map[string]any{"currentPassword": password, "newPassword": "Baru12345", "confirmPassword": "Baru12345"}), 200)
	want(t, u.send("PUT", "/safety-guides/progress", map[string]any{"guideId": "suspicious-message", "itemId": "stop", "checked": true}), 200)
	want(t, u.send("PUT", "/safety-guides/progress", map[string]any{"guideId": "x", "itemId": "y", "checked": true}), 404)

	r := a.send("POST", "/admin/categories", map[string]any{"name": "Kategori uji"})
	want(t, r, 201)
	made := into[id](t, r)
	want(t, a.send("PATCH", "/admin/categories/"+made.ID, map[string]any{"name": "Kategori ubah"}), 200)
	want(t, a.send("PATCH", "/admin/categories/"+made.ID, map[string]any{"isActive": false}), 200)
	want(t, a.send("DELETE", "/admin/categories/"+made.ID, nil), 200)
	me := into[id](t, u.get("/auth/me"))
	for _, p := range []string{"/admin/users?q=Nama&role=USER", "/admin/users/" + me.ID, "/admin/logs?q=Kategori"} {
		want(t, a.get(p), 200)
	}
}
