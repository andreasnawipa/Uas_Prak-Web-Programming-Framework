package scanning

import (
	"encoding/json"
	"os"
	"slices"
	"testing"
)

// Golden test: hasil Go harus sama dengan hasil versi TypeScript lama.
func TestMatchesTypeScript(t *testing.T) {
	raw, err := os.ReadFile("testdata/golden.json")
	if err != nil {
		t.Fatal(err)
	}
	var g struct {
		Rules []struct {
			ID, Name, Category, Type, Pattern, Severity, Explanation string
			Weight                                                   int
		}
		Cases []struct {
			Text, Level, Redacted string
			Score                 int
			IDs, Recs             []string
		}
	}
	if err := json.Unmarshal(raw, &g); err != nil {
		t.Fatal(err)
	}
	var rules []Rule
	for _, r := range g.Rules {
		rules = append(rules, Rule{r.ID, r.Name, r.Category, r.Type, r.Pattern, r.Severity, r.Weight, r.Explanation})
	}
	for n, c := range g.Cases {
		got := Analyze(c.Text, rules)
		ids := []string{}
		for _, i := range got.Indicators {
			ids = append(ids, i.ID)
		}
		if got.Score != c.Score || got.Level != c.Level || !slices.Equal(ids, c.IDs) || !slices.Equal(got.Recommendations, c.Recs) {
			t.Errorf("case %d %.60q: got %d %s %v, want %d %s %v", n, c.Text, got.Score, got.Level, ids, c.Score, c.Level, c.IDs)
		}
		if r := Redact(c.Text); r != c.Redacted {
			t.Errorf("redact case %d: got %.120q want %.120q", n, r, c.Redacted)
		}
	}
}
