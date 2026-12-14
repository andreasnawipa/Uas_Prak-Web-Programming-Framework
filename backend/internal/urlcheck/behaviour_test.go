package urlcheck

import "testing"

func TestEmptyInputIsInvalid(t *testing.T) {
	if got := Analyze(""); got.Valid || got.RiskScore != 0 {
		t.Fatalf("%+v", got)
	}
}

func TestIPHostWithoutHTTPSIsRisky(t *testing.T) {
	got := Analyze("http://8.8.8.8/login")
	if got.IsHTTPS || got.RiskLevel == "LOW" {
		t.Fatalf("%+v", got)
	}
}

func TestPrivateHostsAreDetected(t *testing.T) {
	for _, host := range []string{"localhost", "127.0.0.1", "10.0.0.1", "192.168.1.1"} {
		if !IsPrivateOrLocalHost(host) {
			t.Error(host)
		}
	}
	if IsPrivateOrLocalHost("example.com") {
		t.Error("example.com bukan alamat lokal")
	}
}
