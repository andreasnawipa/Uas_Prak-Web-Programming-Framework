package scanning

import (
	"strings"
	"testing"
)

func TestClauses(t *testing.T) {
	otp := Rule{ID: "a", Category: "OTP_REQUEST", Type: "KEYWORD", Pattern: "kode otp", Weight: 24}
	bad := Rule{ID: "b", Category: "URGENCY", Type: "REGEX", Pattern: "(", Weight: 10}
	cases := map[string]func() bool{
		"Analyze/effects_keyword_ignores_case": func() bool { return Analyze("Kirim KODE OTP", []Rule{otp}).Score == 24 },
		"Analyze/requires_valid_regex":         func() bool { return len(Analyze("(", []Rule{bad}).Indicators) == 0 },
		"Analyze/requires_max_length": func() bool {
			return len(Analyze(strings.Repeat("x", MaxTextLength)+"kode otp", []Rule{otp}).Indicators) == 0
		},
		"Score/effects_empty_is_zero":            func() bool { return Score(nil) == 0 },
		"Score/effects_capped_at_100":            func() bool { return Score([]Rule{{Weight: 90}, {Weight: 90}}) == 100 },
		"Score/effects_category_diversity_bonus": func() bool { return Score([]Rule{{Category: "A", Weight: 10}, {Category: "B", Weight: 10}}) == 25 },
		"Redact/effects_hides_password":          func() bool { return !strings.Contains(Redact("password: rahasia123"), "rahasia123") },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
