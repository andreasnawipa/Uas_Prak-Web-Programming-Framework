package scanning_test

import (
	"context"
	"strings"
	"testing"

	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/testdb"
)

var ctx = context.Background()

func ruleInput() scanning.RuleInput {
	return scanning.RuleInput{Name: "Minta OTP", Category: "OTP_REQUEST", Type: "KEYWORD", Pattern: "kirim otp", Severity: "HIGH", Weight: 40, Explanation: "OTP tidak boleh diminta."}
}

func setup(t *testing.T) (*scanning.Service, scanning.RuleRow) {
	s := scanning.New(testdb.Open(t))
	r, err := s.CreateRule(ctx, ruleInput())
	if err != nil {
		t.Fatal(err)
	}
	return s, r
}

func save(t *testing.T, s *scanning.Service, raw string) scanning.Scan {
	res, err := s.Text(ctx, "tolong kirim OTP sekarang")
	if err != nil {
		t.Fatal(err)
	}
	sc, err := s.Save(ctx, scanning.NewScan{UserID: "u1", Title: "Uji", Result: res, TextLength: 25, RawText: raw, XP: 5})
	if err != nil {
		t.Fatal(err)
	}
	return sc
}

func TestSaveWithoutConsentStoresNoText(t *testing.T) {
	s, _ := setup(t)
	if sc := save(t, s, ""); sc.OriginalText != nil || sc.RawTextConsent {
		t.Fatal("teks tidak boleh disimpan")
	}
	if sc := save(t, s, "password: rahasia9"); strings.Contains(*sc.OriginalText, "rahasia9") {
		t.Fatal("password harus disamarkan")
	}
}

func TestHistoryIsPerOwner(t *testing.T) {
	s, _ := setup(t)
	sc := save(t, s, "")
	f := scanning.Filter{Sort: "newest", Page: platform.Page{Number: 1, Size: 10}}
	for user, want := range map[string]int64{"u1": 1, "u2": 0} {
		if _, total, err := s.History(ctx, user, f); err != nil || total != want {
			t.Fatal(user, total, err)
		}
	}
	if s.Delete(ctx, "u2", sc.ID) == nil {
		t.Fatal("orang lain tidak boleh menghapus")
	}
	ind, err := s.Indicators(ctx, []string{sc.ID})
	if err != nil || len(ind[sc.ID]) != 1 {
		t.Fatal(ind, err)
	}
}

func TestCheckRuleRejects(t *testing.T) {
	for name, change := range map[string]func(*scanning.RuleInput){
		"bobot":    func(r *scanning.RuleInput) { r.Weight = 41 },
		"kategori": func(r *scanning.RuleInput) { r.Category = "X" },
		"regex":    func(r *scanning.RuleInput) { r.Type, r.Pattern = "REGEX", "(" },
		"keyword":  func(r *scanning.RuleInput) { r.Pattern = "ab" },
		"tipe":     func(r *scanning.RuleInput) { r.Type = "X" },
	} {
		in := ruleInput()
		change(&in)
		if scanning.CheckRule(&in) == nil {
			t.Error(name, "harus ditolak")
		}
	}
}

func TestDisabledRuleIsIgnored(t *testing.T) {
	s, r := setup(t)
	off := false
	if _, err := s.UpdateRule(ctx, r.ID, scanning.RuleInput{IsActive: &off}); err != nil {
		t.Fatal(err)
	}
	res, err := s.Text(ctx, "kirim otp")
	if err != nil || res.Score != 0 {
		t.Fatal(res, err)
	}
}

func TestTextRequiresContent(t *testing.T) {
	s, _ := setup(t)
	for _, text := range []string{"", strings.Repeat("a", scanning.MaxTextLength+1)} {
		if _, err := s.Text(ctx, text); err == nil {
			t.Error("harus ditolak")
		}
	}
}
