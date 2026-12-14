package reporting_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/reporting"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := reporting.New(testdb.Open(t), t.TempDir())
	cases := map[string]func() bool{
		"Submit/requires_title": func() bool {
			_, err := s.Submit(ctx, reporting.Draft{UserID: "u", CategoryID: "c", IncidentDate: "2026-01-01"})
			return err != nil
		},
		"Submit/requires_date_not_in_future": func() bool {
			_, err := s.Submit(ctx, reporting.Draft{UserID: "u", CategoryID: "c", Title: "Judul laporan", Description: "Deskripsi kejadian yang cukup panjang.", IncidentDate: "2999-01-01"})
			return err != nil
		},
		"Review/requires_known_status":    func() bool { _, err := s.Review(ctx, "a", "x", "DONE", nil); return err != nil },
		"Review/requires_existing_report": func() bool { _, err := s.Review(ctx, "a", "tidak-ada", "VERIFIED", nil); return err != nil },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
