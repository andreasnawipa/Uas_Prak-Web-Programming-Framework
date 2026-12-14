package scanning

import (
	"regexp"
	"strings"
)

const (
	filler = `(?:\s+(?:saya|anda|kamu|ku|nya|adalah|is|yaitu|nomor|no\.?|baru|lama))*`
	sep    = `\s*[:=\-]?\s*`
)

var (
	codeLabel     = regexp.MustCompile(`(?i)\b(kode\s+otp|kode\s+verifikasi|otp|kode|pin|cvv|cvc|token)\b` + filler + sep + `([A-Za-z0-9\-]*\d[A-Za-z0-9\-]*)`)
	passwordLabel = regexp.MustCompile(`(?i)\b(password|passwd|pass|kata\s*sandi|sandi)\b` + filler + sep + `([^\s,;]+)`)
	cardNumber    = regexp.MustCompile(`\b(?:\d[ -]?){13,19}\b`)
	otpContext    = regexp.MustCompile(`(?i)\b(otp|kode|pin|verifikasi|token)\b`)
	numberRun     = regexp.MustCompile(`[\d.,]+`)
	shortCode     = regexp.MustCompile(`^\d{4,8}$`)
)

// Redact menyamarkan password, OTP, dan nomor kartu sebelum teks disimpan.
// Bersifat best-effort, sehingga teks asli hanya disimpan bila pengguna setuju.
func Redact(text string) string {
	out := codeLabel.ReplaceAllString(text, "${1}: [DISAMARKAN]")
	out = passwordLabel.ReplaceAllString(out, "${1}: [DISAMARKAN]")
	out = cardNumber.ReplaceAllString(out, "[NOMOR-KARTU-DISAMARKAN]")
	if otpContext.MatchString(text) {
		// Pengganti lookaround: ambil seluruh deret angka/titik/koma, lalu samarkan bila murni 4-8 digit.
		out = numberRun.ReplaceAllStringFunc(out, func(run string) string {
			if shortCode.MatchString(strings.TrimSpace(run)) {
				return "[KODE-DISAMARKAN]"
			}
			return run
		})
	}
	return out
}
