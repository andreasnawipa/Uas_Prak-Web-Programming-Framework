// Package scanning mencocokkan pesan dengan aturan deteksi dan menghitung skor risiko.
package scanning

import (
	"math"
	"regexp"
	"slices"
	"strings"
	"unicode/utf16"

	"golang.org/x/text/unicode/norm"
)

const (
	MaxTextLength     = 5000
	diversityBonus    = 5
	diversityBonusMax = 20
	RiskLow           = "LOW"
	RiskMedium        = "MEDIUM"
	RiskHigh          = "HIGH"
)

type Rule struct {
	ID          string `json:"ruleId"`
	Name        string `json:"name"`
	Category    string `json:"category"`
	Type        string `json:"-"`
	Pattern     string `json:"-"`
	Severity    string `json:"severity"`
	Weight      int    `json:"weight"`
	Explanation string `json:"explanation"`
}

type Result struct {
	Score           int      `json:"score"`
	Level           string   `json:"level"`
	Indicators      []Rule   `json:"indicators"`
	Categories      []string `json:"categories"`
	Recommendations []string `json:"recommendations"`
}

var (
	// Sama dengan versi TypeScript: tanda diakritik dan karakter lebar-nol dibuang.
	invisible = regexp.MustCompile(`[\x{0300}-\x{036f}\x{200b}-\x{200d}\x{feff}]`)
	// Spasi menurut definisi \s milik JavaScript.
	spaces = regexp.MustCompile(`[\s\x{000b}\x{00a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}]+`)
)

func normalize(s string) string {
	s = invisible.ReplaceAllString(norm.NFKD.String(s), "")
	s = spaces.ReplaceAllString(strings.ToLower(s), " ")
	return strings.TrimSpace(s)
}

func keywords(pattern string) []string {
	var out []string
	for _, line := range strings.Split(pattern, "\n") {
		if k := normalize(line); k != "" {
			out = append(out, k)
		}
	}
	return out
}

func matches(r Rule, original, normalized string) bool {
	if r.Type == "KEYWORD" {
		return slices.ContainsFunc(keywords(r.Pattern), func(k string) bool { return strings.Contains(normalized, k) })
	}
	// Go memakai RE2: kebal ReDoS, tetapi tidak mendukung lookahead dan backreference.
	re, err := regexp.Compile("(?i)" + r.Pattern)
	return err == nil && re.MatchString(original)
}

// Score menjumlahkan bobot lalu menambah bonus keragaman kategori, dibatasi 0..100.
func Score(items []Rule) int {
	if len(items) == 0 {
		return 0
	}
	sum := 0
	cats := map[string]bool{}
	for _, i := range items {
		sum += max(0, i.Weight)
		cats[i.Category] = true
	}
	if len(cats) > 1 {
		sum += min(diversityBonusMax, (len(cats)-1)*diversityBonus)
	}
	return int(math.Min(100, float64(sum)))
}

func Level(score int) string {
	switch {
	case score >= 60:
		return RiskHigh
	case score >= 30:
		return RiskMedium
	}
	return RiskLow
}

// truncate memotong berdasarkan satuan UTF-16 agar batas panjang sama dengan browser.
func truncate(s string, limit int) string {
	u := utf16.Encode([]rune(s))
	if len(u) <= limit {
		return s
	}
	return string(utf16.Decode(u[:limit]))
}

// Analyze menjalankan semua aturan terhadap teks.
func Analyze(text string, rules []Rule) Result { return analyzeLimit(text, rules, MaxTextLength) }

func analyzeLimit(text string, rules []Rule, limit int) Result {
	input := truncate(text, limit)
	normalized := normalize(input)
	found := []Rule{}
	for _, r := range rules {
		if matches(r, input, normalized) {
			found = append(found, r)
		}
	}
	slices.SortStableFunc(found, func(a, b Rule) int { return b.Weight - a.Weight })
	cats := []string{}
	for _, i := range found {
		if !slices.Contains(cats, i.Category) {
			cats = append(cats, i.Category)
		}
	}
	score := Score(found)
	level := Level(score)
	return Result{score, level, found, cats, Recommendations(level, cats)}
}

var baseAdvice = map[string][]string{
	RiskHigh: {
		"Jangan klik tautan, buka lampiran, atau membalas pesan ini.",
		"Jangan bagikan OTP, PIN, password, atau data pribadi kepada siapa pun.",
		"Verifikasi lewat kanal resmi yang kamu cari sendiri (aplikasi atau situs resmi), bukan dari kontak di dalam pesan.",
		"Blokir pengirim, lalu laporkan lewat fitur Report Scam atau fitur laporan di platform terkait.",
	},
	RiskMedium: {
		"Tahan dulu balasan dan verifikasi pengirim lewat kanal resmi.",
		"Periksa setiap tautan dengan URL Checker sebelum membukanya.",
		"Jangan kirim uang atau data sensitif sebelum identitas pengirim terbukti.",
	},
	RiskLow: {
		"Tidak ada indikator kuat yang cocok, tetapi hasil ini bukan jaminan pesan aman.",
		"Tetap waspada bila pesan mulai meminta uang, kode verifikasi, atau data pribadi.",
		"Ragu? Verifikasi langsung lewat kanal resmi.",
	},
}

var categoryAdvice = map[string]string{
	"OTP_REQUEST":           "Kode OTP tidak pernah diminta oleh pihak resmi lewat chat atau telepon. Jangan berikan kepada siapa pun.",
	"CREDENTIAL_THEFT":      "Jangan masukkan password di halaman yang dibuka dari pesan. Buka aplikasi atau situs resmi secara manual.",
	"FINANCIAL_REQUEST":     "Jangan transfer uang atas permintaan pesan. Hubungi orang atau lembaga terkait lewat nomor yang sudah kamu kenal.",
	"SUSPICIOUS_LINK":       "Jangan buka tautan di pesan ini. Salin tautan ke URL Checker untuk analisis tanpa membukanya.",
	"IMPERSONATION":         "Konfirmasi identitas pengirim lewat panggilan atau kanal lain yang sudah kamu kenal.",
	"PRIZE_GIVEAWAY":        "Undian resmi tidak meminta biaya atau data pribadi untuk mencairkan hadiah.",
	"SUSPICIOUS_EMPLOYMENT": "Perusahaan resmi tidak memungut biaya pendaftaran atau meminta setoran dari pelamar.",
	"URGENCY":               "Tekanan waktu adalah taktik umum penipuan. Beri dirimu waktu untuk memeriksa.",
}

// Recommendations memberi saran sesuai level, ditambah maksimal empat saran per kategori.
func Recommendations(level string, categories []string) []string {
	out := slices.Clone(baseAdvice[level])
	extra := 0
	for _, c := range categories {
		if s, ok := categoryAdvice[c]; ok && extra < 4 {
			out = append(out, s)
			extra++
		}
	}
	return out
}
