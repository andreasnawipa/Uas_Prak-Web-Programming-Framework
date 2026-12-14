package urlcheck

import "testing"

func TestClauses(t *testing.T) {
	cases := map[string]func() bool{
		"Analyze/requires_not_empty":         func() bool { return !Analyze("  ").Valid },
		"Analyze/requires_http_scheme":       func() bool { return !Analyze("ftp://contoh.com").Valid },
		"Analyze/requires_no_spaces":         func() bool { return !Analyze("https://con toh.com").Valid },
		"Analyze/requires_max_2048":          func() bool { return !Analyze("https://a.com/" + string(make([]byte, 2100))).Valid },
		"Analyze/effects_flags_ip_host":      func() bool { return Analyze("http://8.8.8.8").RiskScore >= 25 },
		"IsPrivate/effects_blocks_local_ips": func() bool { return IsPrivateOrLocalHost("10.0.0.1") && !IsPrivateOrLocalHost("8.8.8.8") },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
