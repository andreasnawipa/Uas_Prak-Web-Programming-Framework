package reporting_test

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/reporting"
	"trustguard/backend/internal/testdb"
)

var ctx = context.Background()

func draft() reporting.Draft {
	return reporting.Draft{UserID: "u1", CategoryID: "c1", Title: "Penipuan undian", Description: "Saya diminta mentransfer biaya admin.", IncidentDate: "2026-01-10"}
}

func setup(t *testing.T) *reporting.Service { return reporting.New(testdb.Open(t), t.TempDir()) }

func TestDetectByContent(t *testing.T) {
	for in, want := range map[string]string{"\x89PNG\r\n\x1a\nx": "png", "\xff\xd8\xffx": "jpg", "%PDF-1.7": "pdf", "MZ\x90": ""} {
		if _, ext := reporting.Detect([]byte(in)); ext != want {
			t.Errorf("Detect(%q) = %q", in, ext)
		}
	}
}

func TestSubmitStoresEvidenceUnderRandomName(t *testing.T) {
	s := setup(t)
	d := draft()
	d.File, d.FileName = []byte("%PDF-1.7 isi"), "../../etc/bukti.pdf"
	r, err := s.Submit(ctx, d)
	if err != nil || *r.EvidenceName != "bukti.pdf" || *r.EvidencePath == "bukti.pdf" || r.Status != "PENDING" {
		t.Fatal(r, err)
	}
	b, err := s.Evidence(r)
	if err != nil || string(b) != "%PDF-1.7 isi" {
		t.Fatal(err)
	}
}

func TestSubmitRejectsBadInput(t *testing.T) {
	s := setup(t)
	for name, change := range map[string]func(*reporting.Draft){
		"judul":        func(d *reporting.Draft) { d.Title = "x" },
		"masa depan":   func(d *reporting.Draft) { d.IncidentDate = "2999-01-01" },
		"bukan gambar": func(d *reporting.Draft) { d.File = []byte("<script>") },
		"terlalu besar": func(d *reporting.Draft) {
			d.File = append([]byte("%PDF-"), make([]byte, reporting.MaxEvidenceBytes)...)
		},
	} {
		d := draft()
		change(&d)
		if _, err := s.Submit(ctx, d); err == nil {
			t.Error(name, "harus ditolak")
		}
	}
}

func TestReviewValidatesStatus(t *testing.T) {
	s := setup(t)
	r, err := s.Submit(ctx, draft())
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Review(ctx, "admin", r.ID, "SELESAI", nil); err == nil {
		t.Fatal("status asing harus ditolak")
	}
	if _, err := s.Review(ctx, "admin", r.ID, "VERIFIED", nil); err != nil {
		t.Fatal(err)
	}
	got, _ := s.Get(ctx, r.ID)
	if got.Status != "VERIFIED" || *got.ReviewedByID != "admin" {
		t.Fatal(got)
	}
}

func TestListFiltersByOwner(t *testing.T) {
	s := setup(t)
	if _, err := s.Submit(ctx, draft()); err != nil {
		t.Fatal(err)
	}
	f := reporting.Filter{Owner: "orang-lain"}
	f.Page.Number, f.Page.Size = 1, 10
	items, total, err := s.List(ctx, f)
	if err != nil || total != 0 || len(items) != 0 {
		t.Fatal(total, err)
	}
}
