package rewards

import "testing"

func TestLevelThresholds(t *testing.T) {
	for xp, want := range map[int]int{0: 1, 99: 1, 100: 2, 299: 2, 300: 3} {
		if got := Level(xp); got != want {
			t.Errorf("Level(%d) = %d, ingin %d", xp, got, want)
		}
	}
}
