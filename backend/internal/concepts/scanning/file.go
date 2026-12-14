package scanning

import (
	"math"
	"regexp"
	"slices"
	"strings"
	"unicode"

	"trustguard/backend/internal/urlcheck"
)

// File dibaca di browser; penilaiannya dilakukan di sini.

const (
	MaxFileTextLength = 100_000
	maxLinks          = 50
	minReadable       = 20
	minURLScore       = 15
)

type Finding struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Severity    string `json:"severity"`
	Weight      int    `json:"weight"`
	Explanation string `json:"explanation"`
}

type Link struct {
	URL   string `json:"url"`
	Label string `json:"label,omitempty"`
}

type CheckedLink struct {
	Link
	Analysis urlcheck.Analysis `json:"analysis"`
}

type FileContent struct {
	Text     string    `json:"text"`
	Links    []Link    `json:"links"`
	Findings []Finding `json:"findings"`
	Complete bool      `json:"complete"`
}

type Assessment struct {
	Verdict         string        `json:"verdict"`
	Score           int           `json:"score"`
	Level           string        `json:"level"`
	TextResult      Result        `json:"textResult"`
	Findings        []Finding     `json:"findings"`
	Links           []CheckedLink `json:"links"`
	Recommendations []string      `json:"recommendations"`
}

var (
	urlInText = regexp.MustCompile("(?i)(?:https?://|www\\.)[^\\s<>\"'`{}|\\\\^]+|(?:[a-z0-9-]+\\.)+(?:com|id|net|org|xyz|top|click|icu|tk|ly|gd|cc|me|info|online|site|shop|support|link|vip)/[^\\s<>\"'`{}|\\\\^]*")
	domainRe  = regexp.MustCompile(`(?i)^(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?::\d+)?(?:[/?#]\S*)?$`)
	webLink   = regexp.MustCompile(`(?i)^(https?://|www\.)`)
	httpLink  = regexp.MustCompile(`(?i)^https?:`)
)

// ExtractURLs menemukan tautan di dalam teks, tanpa bagian domain dari alamat email.
func ExtractURLs(text string) []string {
	out := []string{}
	for _, m := range urlInText.FindAllStringIndex(text, -1) {
		if m[0] > 0 {
			p := rune(text[m[0]-1])
			bare := !webLink.MatchString(text[m[0]:m[1]])
			if p == '@' || p == '.' || p == '-' || p == '_' || unicode.IsLetter(p) || unicode.IsDigit(p) || (bare && p == '/') {
				continue
			}
		}
		u := strings.TrimRight(text[m[0]:m[1]], ".,;:!?)]}>")
		if !slices.Contains(out, u) {
			out = append(out, u)
		}
	}
	return out
}

func domainOf(v string) string {
	m := domainRe.FindStringSubmatch(strings.TrimSpace(v))
	if m == nil {
		return ""
	}
	return urlcheck.RegistrableDomain(strings.TrimPrefix(strings.ToLower(m[1]), "www."))
}

// Mismatch: teks tautan menampilkan satu domain, tetapi menuju domain lain.
func Mismatch(links []Link) bool {
	return slices.ContainsFunc(links, func(l Link) bool {
		shown := domainOf(l.Label)
		if shown == "" {
			return false
		}
		if real := domainOf(l.URL); real != "" {
			return shown != real
		}
		return httpLink.MatchString(l.URL)
	})
}

func mostlyNonLatin(s string) bool {
	letters, latin := 0, 0
	for _, r := range s {
		if unicode.IsLetter(r) {
			letters++
			if unicode.Is(unicode.Latin, r) {
				latin++
			}
		}
	}
	return letters > 0 && float64(latin)/float64(letters) < 0.5
}

// AssessFile memberi vonis untuk isi file yang sudah diekstrak.
func AssessFile(f FileContent, rules []Rule) Assessment {
	parts := []string{f.Text}
	for _, l := range f.Links {
		parts = append(parts, l.URL)
	}
	text := analyzeLimit(strings.Join(parts, "\n"), rules, MaxFileTextLength)

	seen := map[string]bool{}
	candidates := []Link{}
	for _, l := range f.Links {
		if webLink.MatchString(l.URL) && !seen[l.URL] {
			seen[l.URL] = true
			candidates = append(candidates, l)
		}
	}
	for _, u := range ExtractURLs(f.Text) {
		if !seen[u] {
			seen[u] = true
			candidates = append(candidates, Link{URL: u})
		}
	}
	links := []CheckedLink{}
	for _, l := range candidates[:min(500, len(candidates))] {
		if a := urlcheck.Analyze(l.URL); a.Valid {
			links = append(links, CheckedLink{l, a})
		}
	}
	slices.SortStableFunc(links, func(a, b CheckedLink) int { return b.Analysis.RiskScore - a.Analysis.RiskScore })
	links = links[:min(maxLinks, len(links))]

	findings := append([]Finding{}, f.Findings...)
	if Mismatch(f.Links) {
		findings = append(findings, Finding{"link-mismatch", "Tautan menyamar", "HIGH", 40, "Alamat yang tertulis di dokumen berbeda dengan alamat tujuan sebenarnya."})
	}
	urlScore := 0
	if len(links) > 0 && links[0].Analysis.RiskScore >= minURLScore {
		urlScore = links[0].Analysis.RiskScore
	}
	fileScore := 0
	for _, x := range findings {
		fileScore += x.Weight
	}
	score := min(100, max(urlScore, text.Score+fileScore+int(math.Round(float64(urlScore)/2))))
	level := Level(score)

	verdict := "NO_INDICATOR"
	switch {
	case level == RiskHigh:
		verdict = "DANGEROUS"
	case level == RiskMedium:
		verdict = "SUSPICIOUS"
	case len([]rune(strings.Join(strings.Fields(f.Text), ""))) < minReadable || !f.Complete || mostlyNonLatin(f.Text):
		verdict = "UNVERIFIABLE"
	}
	advice := Recommendations(level, text.Categories)
	if verdict == "UNVERIFIABLE" {
		advice = []string{"Isi file tidak terbaca atau tidak bisa dinilai seluruhnya, jadi jangan anggap file ini aman.", "Pastikan pengirimnya dan tanyakan lewat kanal resmi sebelum mengikuti instruksi apa pun.", "Bila berupa gambar, coba unggah yang lebih jelas atau salin teksnya ke tab Teks."}
	}
	return Assessment{verdict, score, level, text, findings, links, advice}
}
