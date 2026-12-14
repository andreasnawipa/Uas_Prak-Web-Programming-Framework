package rewards

import (
	"encoding/json"
	"os"
	"testing"
)

func TestLevelProgressMatchesTypeScript(t *testing.T) {
	raw, err := os.ReadFile("testdata/golden.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		XP int `json:"xp"`
		Progress
	}
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, c := range cases {
		if got := LevelProgress(c.XP); got != c.Progress {
			t.Errorf("xp %d: got %+v want %+v", c.XP, got, c.Progress)
		}
	}
}

func TestUnlocked(t *testing.T) {
	if got := Unlocked(Stats{Scans: 1, Level: 1}); len(got) != 1 || got[0] != "first_scan" {
		t.Fatalf("got %v", got)
	}
}
