// Package safebrowsing adalah adapter opsional ke Google Safe Browsing.
// Butuh persetujuan dosen (C1.1). Tanpa API key, fitur ini tidak aktif.
package safebrowsing

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"time"
)

type Result struct {
	Status   string   `json:"status"`
	Provider string   `json:"provider,omitempty"`
	Threats  []string `json:"threats,omitempty"`
	Message  string   `json:"message"`
}

type Checker interface {
	Check(ctx context.Context, target string) Result
}

type Client struct{ Key string }

const provider = "Google Safe Browsing"

// Check hanya mengirim teks URL ke endpoint tetap Google; URL pengguna tidak pernah diakses.
func (c Client) Check(ctx context.Context, target string) Result {
	if c.Key == "" {
		return Result{Status: "not_configured", Message: "Layanan reputasi eksternal belum dikonfigurasi. Hasil hanya berdasarkan analisis heuristik."}
	}
	failed := Result{Status: "error", Provider: provider, Message: "Layanan reputasi tidak merespons. Hasil heuristik tetap berlaku."}
	body, _ := json.Marshal(map[string]any{
		"client": map[string]string{"clientId": "trustguard", "clientVersion": "1.0.0"},
		"threatInfo": map[string]any{
			"threatTypes":      []string{"MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"},
			"platformTypes":    []string{"ANY_PLATFORM"},
			"threatEntryTypes": []string{"URL"},
			"threatEntries":    []map[string]string{{"url": target}},
		},
	})
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, fmt.Sprintf("https://safebrowsing.googleapis.com/v4/threatMatches:find?key=%s", url.QueryEscape(c.Key)), bytes.NewReader(body))
	if err != nil {
		return failed
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return failed
	}
	defer res.Body.Close()
	var out struct {
		Matches []struct{ ThreatType string }
	}
	if res.StatusCode != http.StatusOK || json.NewDecoder(res.Body).Decode(&out) != nil {
		return failed
	}
	threats := []string{}
	for _, m := range out.Matches {
		if !slices.Contains(threats, m.ThreatType) {
			threats = append(threats, m.ThreatType)
		}
	}
	if len(threats) > 0 {
		return Result{"flagged", provider, threats, "URL tercatat pada daftar ancaman layanan reputasi. Jangan buka tautan ini."}
	}
	return Result{Status: "clean", Provider: provider, Message: "Tidak ditemukan pada daftar ancaman layanan ini. Ini bukan jaminan bahwa tautan aman."}
}
