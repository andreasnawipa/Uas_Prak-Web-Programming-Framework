package urlcheck

import (
	"encoding/json"
	"os"
	"slices"
	"testing"
)

func TestMatchesTypeScript(t *testing.T) {
	raw, err := os.ReadFile("testdata/golden.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		URL, Level, Domain string
		Valid              bool
		Score              int
		IDs                []string
	}
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, c := range cases {
		got := Analyze(c.URL)
		ids := []string{}
		for _, i := range got.Indicators {
			ids = append(ids, i.ID)
		}
		if got.Valid != c.Valid || got.RiskScore != c.Score || got.RiskLevel != c.Level || got.RegistrableDomain != c.Domain || !slices.Equal(ids, c.IDs) {
			t.Errorf("%q: got %v %d %v %q, want %v %d %v %q", c.URL, got.Valid, got.RiskScore, ids, got.RegistrableDomain, c.Valid, c.Score, c.IDs, c.Domain)
		}
	}
}
