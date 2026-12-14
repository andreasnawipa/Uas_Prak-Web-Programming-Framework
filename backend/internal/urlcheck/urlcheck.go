// Package urlcheck menganalisis teks URL secara heuristik tanpa pernah membuka tautannya.
package urlcheck

import (
	"net/netip"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
)

type Indicator struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Severity    string `json:"severity"`
	Weight      int    `json:"weight"`
	Explanation string `json:"explanation"`
}

type Analysis struct {
	Valid             bool        `json:"valid"`
	Error             string      `json:"error,omitempty"`
	Input             string      `json:"input"`
	NormalizedURL     string      `json:"normalizedUrl,omitempty"`
	Protocol          string      `json:"protocol,omitempty"`
	IsHTTPS           bool        `json:"isHttps"`
	Hostname          string      `json:"hostname,omitempty"`
	RegistrableDomain string      `json:"registrableDomain,omitempty"`
	SubdomainCount    int         `json:"subdomainCount"`
	RiskScore         int         `json:"riskScore"`
	RiskLevel         string      `json:"riskLevel"`
	Indicators        []Indicator `json:"indicators"`
	Limitations       []string    `json:"limitations"`
}

var limitations = []string{
	"Analisis ini bersifat heuristik dan hanya membaca teks URL; tautan tidak dibuka dan isi halaman tidak diperiksa.",
	"HTTPS hanya berarti koneksi terenkripsi, bukan jaminan situs aman. Situs penipuan pun bisa memakai HTTPS.",
	"Skor bukan probabilitas penipuan dan bukan bukti pasti. Tidak adanya indikator tidak berarti tautan aman.",
}

// Urutan penting: brand pertama yang cocok yang dilaporkan.
var brands = []struct {
	name    string
	domains []string
}{
	{"bca", []string{"bca.co.id", "klikbca.com"}}, {"klikbca", []string{"bca.co.id", "klikbca.com"}},
	{"bri", []string{"bri.co.id"}}, {"bni", []string{"bni.co.id"}}, {"mandiri", []string{"bankmandiri.co.id"}},
	{"dana", []string{"dana.id"}}, {"ovo", []string{"ovo.id"}}, {"gopay", []string{"gopay.co.id", "gojek.com"}},
	{"gojek", []string{"gojek.com"}}, {"shopee", []string{"shopee.co.id", "shopee.com"}},
	{"tokopedia", []string{"tokopedia.com"}}, {"lazada", []string{"lazada.co.id", "lazada.com"}},
	{"traveloka", []string{"traveloka.com"}}, {"whatsapp", []string{"whatsapp.com", "whatsapp.net", "wa.me"}},
	{"instagram", []string{"instagram.com"}}, {"facebook", []string{"facebook.com", "fb.com"}},
	{"tiktok", []string{"tiktok.com"}}, {"linkedin", []string{"linkedin.com"}},
	{"google", []string{"google.com", "google.co.id"}}, {"microsoft", []string{"microsoft.com", "live.com"}},
	{"apple", []string{"apple.com", "icloud.com"}}, {"netflix", []string{"netflix.com"}},
	{"paypal", []string{"paypal.com"}}, {"telkomsel", []string{"telkomsel.com"}},
	{"pegadaian", []string{"pegadaian.co.id"}},
}

var (
	shorteners    = words("bit.ly tinyurl.com t.co goo.gl ow.ly is.gd buff.ly cutt.ly rebrand.ly s.id shorturl.at rb.gy tiny.cc bit.do t.ly")
	badTLDs       = words("zip mov top xyz click tk gq cf ml ga icu work support cam rest monster country loan men")
	riskyWords    = words("login signin verify verifikasi secure update akun account bantuan support hadiah claim klaim otp password banking wallet refund promo gratis undian")
	dangerousExts = words(".apk .exe .scr .msi .bat .cmd .jar .vbs .ps1")
	secondLevel   = words("co com net org or go ac web my sch mil biz")

	badScheme    = regexp.MustCompile(`(?i)^(javascript|data|vbscript|file|blob):`)
	withScheme   = regexp.MustCompile(`(?i)^[a-z][a-z0-9+.-]*://`)
	anyScheme    = regexp.MustCompile(`(?i)^[a-z][a-z0-9+.-]*:`)
	hostPort     = regexp.MustCompile(`^[^/?#]+:\d+`)
	ipv4         = regexp.MustCompile(`^\d{1,3}(\.\d{1,3}){3}$`)
	encodedChar  = regexp.MustCompile(`(?i)%[0-9a-f]{2}`)
	authorityEnd = regexp.MustCompile(`[/?#]`)
)

func words(s string) []string { return strings.Fields(s) }

func level(score int) string {
	switch {
	case score >= 60:
		return "HIGH"
	case score >= 30:
		return "MEDIUM"
	}
	return "LOW"
}

// RegistrableDomain mengambil domain utama dari sebuah host.
func RegistrableDomain(host string) string {
	l := strings.Split(host, ".")
	if len(l) <= 2 {
		return host
	}
	n := 2
	if len(l[len(l)-1]) == 2 && slices.Contains(secondLevel, l[len(l)-2]) {
		n = 3
	}
	return strings.Join(l[len(l)-n:], ".")
}

// IsPrivateOrLocalHost menandai host yang tidak boleh dikirim ke layanan pihak ketiga.
func IsPrivateOrLocalHost(host string) bool {
	h := strings.ToLower(host)
	if h == "localhost" || strings.HasPrefix(h, "[") || strings.Contains(h, ":") {
		return true
	}
	for _, s := range []string{".localhost", ".local", ".internal", ".lan"} {
		if strings.HasSuffix(h, s) {
			return true
		}
	}
	if ip, err := netip.ParseAddr(h); err == nil {
		cgnat := netip.MustParsePrefix("100.64.0.0/10")
		a := ip.As4()
		return ip.IsPrivate() || ip.IsLoopback() || ip.IsLinkLocalUnicast() || cgnat.Contains(ip) || a[0] == 0 || a[0] >= 224
	}
	return !strings.Contains(h, ".")
}

func levenshtein(a, b string) int {
	prev := make([]int, len(b)+1)
	for i := range prev {
		prev[i] = i
	}
	for i := 1; i <= len(a); i++ {
		curr := []int{i}
		for j := 1; j <= len(b); j++ {
			cost := 1
			if a[i-1] == b[j-1] {
				cost = 0
			}
			curr = append(curr, min(prev[j]+1, curr[j-1]+1, prev[j-1]+cost))
		}
		prev = curr
	}
	return prev[len(b)]
}

var leet = strings.NewReplacer("0", "o", "3", "e", "5", "s", "4", "a", "$", "s")

func impersonation(host, registrable, path string) *Indicator {
	for _, b := range brands {
		for _, d := range b.domains {
			if registrable == d || strings.HasSuffix(registrable, "."+d) {
				return nil
			}
		}
	}
	sld, _, _ := strings.Cut(registrable, ".")
	sub := host[:max(0, len(host)-len(registrable))]
	base := leet.Replace(sld)
	variants := []string{
		strings.ReplaceAll(strings.ReplaceAll(base, "1", "l"), "-", ""),
		strings.ReplaceAll(strings.ReplaceAll(base, "1", "i"), "-", ""),
	}
	for _, b := range brands {
		n := b.name
		has := func(s string) bool { return s == n || (len(n) >= 4 && strings.Contains(s, n)) }
		if slices.Contains(variants, n) {
			return &Indicator{"brand-lookalike", "Domain meniru brand", "HIGH", 30, `Nama domain "` + sld + `" menyerupai brand ` + n + ` tetapi bukan domain resminya.`}
		}
		if len(n) >= 6 {
			limit := 1
			if len(n) >= 8 {
				limit = 2
			}
			if slices.ContainsFunc(variants, func(v string) bool { return levenshtein(v, n) <= limit }) {
				return &Indicator{"brand-typosquat", "Domain mirip brand (typosquatting)", "HIGH", 30, `Nama domain "` + sld + `" hanya berbeda sedikit dari brand ` + n + `. Penipu sering memakai salah ketik yang sengaja dibuat.`}
			}
		}
		if slices.ContainsFunc(strings.Split(sld, "-"), has) {
			return &Indicator{"brand-in-domain", "Nama brand dicampur kata lain", "HIGH", 25, "Domain memuat nama brand " + n + " bersama kata lain, tetapi bukan domain resmi " + n + "."}
		}
		if slices.ContainsFunc(strings.Split(sub, "."), has) {
			return &Indicator{"brand-in-subdomain", "Nama brand di subdomain", "HIGH", 30, "Nama brand " + n + " muncul di subdomain, padahal domain utamanya (" + registrable + ") bukan milik " + n + "."}
		}
	}
	for _, b := range brands {
		if len(b.name) >= 4 && strings.Contains(path, b.name) {
			return &Indicator{"brand-in-path", "Nama brand pada path URL", "MEDIUM", 12, "Nama brand " + b.name + " ada di path URL, tetapi domain utamanya bukan milik " + b.name + "."}
		}
	}
	return nil
}

func invalid(input, msg string) Analysis {
	return Analysis{Error: msg, Input: input, RiskLevel: "LOW", Indicators: []Indicator{}, Limitations: limitations}
}

const badFormat = "Format URL tidak valid. Gunakan bentuk seperti https://contoh.com/halaman."

// Analyze menilai struktur sebuah URL.
func Analyze(raw string) Analysis {
	input := strings.TrimSpace(raw)
	switch {
	case input == "":
		return invalid(input, "URL tidak boleh kosong.")
	case len(input) > 2048:
		return invalid(input, "URL terlalu panjang (maksimal 2048 karakter).")
	case strings.ContainsFunc(input, unicode.IsSpace):
		return invalid(input, "URL tidak boleh mengandung spasi.")
	case badScheme.MatchString(input):
		return invalid(input, "Skema URL berbahaya atau tidak didukung. Hanya http dan https yang dianalisis.")
	}
	hasScheme := withScheme.MatchString(input)
	if anyScheme.MatchString(input) && !hasScheme && !hostPort.MatchString(input) {
		return invalid(input, badFormat)
	}
	full := input
	if !hasScheme {
		full = "http://" + input
	}
	u, err := url.Parse(full)
	if err != nil || u.Host == "" {
		return invalid(input, badFormat)
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return invalid(input, "Hanya URL http dan https yang dapat dianalisis.")
	}
	if p := u.Port(); p != "" {
		if n, err := strconv.Atoi(p); err != nil || n > 65535 {
			return invalid(input, badFormat)
		}
	}
	host := strings.ToLower(u.Hostname())
	isIP := ipv4.MatchString(host) || strings.Contains(host, ":")
	if !isIP && !strings.Contains(host, ".") {
		return invalid(input, "Domain tidak valid: tidak ada akhiran domain (misal .com).")
	}

	registrable, subdomains := host, 0
	labels := strings.Split(host, ".")
	if !isIP {
		registrable = RegistrableDomain(host)
		subdomains = max(0, len(labels)-len(strings.Split(registrable, ".")))
	}
	tld := labels[len(labels)-1]
	if u.Path == "" {
		u.Path = "/"
	}
	pathAndQuery := u.EscapedPath()
	if u.RawQuery != "" {
		pathAndQuery += "?" + u.RawQuery
	}
	path := strings.ToLower(pathAndQuery)

	found := []Indicator{}
	add := func(id, name, sev string, w int, why string) { found = append(found, Indicator{id, name, sev, w, why}) }

	if !hasScheme {
		add("no-scheme", "Skema tidak disebutkan", "LOW", 3, "URL tidak menyebut http/https; skema diasumsikan saat analisis.")
	} else if u.Scheme == "http" {
		add("no-https", "Tidak memakai HTTPS", "MEDIUM", 15, "Koneksi tidak terenkripsi. Data yang diketik di situs ini bisa disadap.")
	}
	if u.User != nil && u.User.String() != "" {
		add("userinfo", "Ada kredensial/“@” di URL", "HIGH", 25, "Bagian sebelum tanda @ sering dipakai untuk menyamarkan tujuan sebenarnya sebuah tautan.")
	}
	if isIP {
		add("ip-host", "Alamat IP sebagai domain", "HIGH", 25, "Layanan resmi hampir selalu memakai nama domain, bukan alamat IP mentah.")
	}
	rest := input
	if hasScheme {
		_, rest, _ = strings.Cut(input, "://")
	}
	authority := authorityEnd.Split(rest, 2)[0]
	if strings.Contains(host, "xn--") {
		add("punycode", "Domain memakai punycode (xn--)", "HIGH", 20, "Punycode dapat dipakai untuk menampilkan karakter yang tampak mirip huruf biasa (serangan homograf).")
	} else if strings.ContainsFunc(authority, func(r rune) bool { return r > unicode.MaxASCII }) {
		add("non-ascii", "Karakter non-ASCII pada domain", "HIGH", 20, "Karakter yang tampak seperti huruf Latin tetapi berbeda bisa menyamarkan domain palsu.")
	}
	if !isIP && slices.Contains(badTLDs, tld) {
		add("suspicious-tld", "Akhiran domain ."+tld+" sering disalahgunakan", "MEDIUM", 12, "Akhiran domain ini kerap dipakai untuk situs sekali pakai. Bukan bukti, hanya sinyal tambahan.")
	}
	if slices.Contains(shorteners, registrable) {
		add("shortener", "Layanan pemendek URL", "MEDIUM", 15, "Tujuan sebenarnya disembunyikan. Gunakan fitur pratinjau pemendek URL atau tanyakan tautan aslinya.")
	}
	if subdomains >= 3 {
		add("many-subdomains", "Terlalu banyak subdomain", "MEDIUM", 10, "Banyak lapisan subdomain dipakai untuk membuat nama brand terlihat di awal alamat.")
	}
	if strings.Count(host, "-") >= 3 {
		add("many-hyphens", "Banyak tanda hubung pada domain", "LOW", 8, "Domain panjang bertanda hubung sering dipakai untuk meniru nama layanan resmi.")
	}
	if len(host) > 40 {
		add("long-host", "Nama domain sangat panjang", "LOW", 6, "Nama domain yang panjang dapat menyembunyikan bagian pentingnya.")
	}
	if p := u.Port(); p != "" && (u.Scheme != "https" || p != "443") && (u.Scheme != "http" || p != "80") {
		add("odd-port", "Port tidak standar", "MEDIUM", 8, "Situs umum jarang memakai port khusus pada tautan yang dikirim ke pengguna.")
	}
	lowerPath := strings.ToLower(u.EscapedPath())
	if slices.ContainsFunc(dangerousExts, func(e string) bool { return strings.HasSuffix(lowerPath, e) }) {
		add("download", "Tautan mengarah ke file yang dapat dieksekusi", "HIGH", 25, "File seperti .apk atau .exe dari sumber tak dikenal berisiko memasang malware. Pasang aplikasi hanya dari toko resmi.")
	}
	var inHost, inPath []string
	for _, w := range riskyWords {
		if strings.Contains(host, w) {
			inHost = append(inHost, w)
		} else if strings.Contains(path, w) {
			inPath = append(inPath, w)
		}
	}
	if len(inHost) > 0 {
		add("risky-host-words", "Kata pemancing pada domain", "MEDIUM", min(16, len(inHost)*8), "Domain memuat kata seperti "+strings.Join(inHost[:min(3, len(inHost))], ", ")+" yang lazim dipakai untuk memancing pengguna.")
	}
	if len(inPath) > 0 {
		add("risky-path-words", "Kata pemancing pada path", "LOW", min(10, len(inPath)*5), "Path memuat kata seperti "+strings.Join(inPath[:min(3, len(inPath))], ", ")+".")
	}
	if len(encodedChar.FindAllString(input, -1)) >= 5 {
		add("encoded", "Banyak karakter ter-encode", "LOW", 6, "Encoding berlebihan kadang dipakai untuk menyembunyikan isi tautan.")
	}
	if len(input) > 150 {
		add("long-url", "URL sangat panjang", "LOW", 5, "URL yang sangat panjang dapat menyembunyikan bagian penting atau parameter pelacakan.")
	}
	if !isIP {
		if b := impersonation(host, registrable, path); b != nil {
			found = append(found, *b)
		}
	}
	score := 0
	for _, i := range found {
		score += i.Weight
	}
	score = min(100, score)
	slices.SortStableFunc(found, func(a, b Indicator) int { return b.Weight - a.Weight })
	return Analysis{
		Valid: true, Input: input, NormalizedURL: u.String(), Protocol: u.Scheme, IsHTTPS: u.Scheme == "https",
		Hostname: host, RegistrableDomain: registrable, SubdomainCount: subdomains,
		RiskScore: score, RiskLevel: level(score), Indicators: found, Limitations: limitations,
	}
}
