package rewards

import (
	"slices"
	"testing"
)

func TestClauses(t *testing.T) {
	cases := map[string]func() bool{
		"Level/effects_starts_at_1":        func() bool { return Level(0) == 1 },
		"Level/requires_full_threshold":    func() bool { return Level(99) == 1 && Level(100) == 2 },
		"LevelProgress/effects_resets":     func() bool { return LevelProgress(100).Percent == 0 },
		"Unlocked/requires_target_reached": func() bool { return len(Unlocked(Stats{Level: 1})) == 0 },
		"Unlocked/effects_multiple_badges": func() bool { return slices.Contains(Unlocked(Stats{Scans: 10}), "scanner_10") },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
