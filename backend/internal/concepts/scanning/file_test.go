package scanning

import (
	"reflect"
	"testing"
)

func TestExtractURLsSkipsEmailDomains(t *testing.T) {
	got := ExtractURLs("Kirim ke admin@contoh.com/x, buka https://a.example.com/p. atau bit.ly/abc")
	want := []string{"https://a.example.com/p", "bit.ly/abc"}
	if !reflect.DeepEqual(got, want) {
		t.Fatal(got)
	}
}

func TestMismatch(t *testing.T) {
	if !Mismatch([]Link{{URL: "http://jahat.xyz", Label: "www.bca.co.id"}}) {
		t.Fatal("harus terdeteksi")
	}
	if Mismatch([]Link{{URL: "https://www.bca.co.id/a", Label: "bca.co.id"}, {URL: "http://jahat.xyz", Label: "klik di sini"}}) {
		t.Fatal("tidak boleh terdeteksi")
	}
}

func TestAssessFileVerdicts(t *testing.T) {
	clean := "Jadwal rapat kelompok hari Senin pukul sembilan pagi."
	for name, c := range map[string]struct {
		file FileContent
		want string
	}{
		"bersih":        {FileContent{Text: clean, Complete: true}, "NO_INDICATOR"},
		"kosong":        {FileContent{Complete: true}, "UNVERIFIABLE"},
		"tak lengkap":   {FileContent{Text: clean}, "UNVERIFIABLE"},
		"temuan berat":  {FileContent{Text: clean, Complete: true, Findings: []Finding{{ID: "macro", Weight: 70}}}, "DANGEROUS"},
		"temuan sedang": {FileContent{Text: clean, Complete: true, Findings: []Finding{{ID: "x", Weight: 40}}}, "SUSPICIOUS"},
	} {
		if got := AssessFile(c.file, nil); got.Verdict != c.want {
			t.Error(name, got.Verdict, got.Score)
		}
	}
}
