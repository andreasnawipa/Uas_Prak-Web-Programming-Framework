// Package rewards menangani XP, level, dan badge.
package rewards

import "math"

const (
	ScanSavedXP      = 5
	ScanDailyLimit   = 5
	ScanMinText      = 20
	ReportXP         = 15
	ReportDailyLimit = 3
	GuideXP          = 20
)

var ChallengeXP = map[string]int{"EASY": 10, "MEDIUM": 15, "HARD": 20}

func XPRequired(level int) int { return 50 * level * (level - 1) }

func Level(xp int) int {
	level := 1
	for xp >= XPRequired(level+1) {
		level++
	}
	return level
}

type Progress struct {
	Level     int `json:"level"`
	XPInto    int `json:"xpIntoLevel"`
	XPForNext int `json:"xpForNext"`
	Percent   int `json:"percent"`
}

func LevelProgress(xp int) Progress {
	l := Level(xp)
	into, span := xp-XPRequired(l), XPRequired(l+1)-XPRequired(l)
	pct := int(math.Min(100, math.Round(float64(into)/float64(span)*100)))
	return Progress{l, into, span, pct}
}

type Stats struct{ Scans, ChallengesSolved, Reports, GuidesCompleted, Level, XP int }

type Badge struct {
	Key         string `json:"key"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Icon        string `json:"icon"`
	Metric      string `json:"-"`
	Target      int    `json:"target"`
}

var Badges = []Badge{
	{"first_scan", "Pengamat pertama", "Simpan 1 hasil analisis pesan.", "eye", "scans", 1},
	{"scanner_10", "Analis rutin", "Simpan 10 hasil analisis pesan.", "scan", "scans", 10},
	{"first_solve", "Langkah pertama", "Jawab 1 skenario challenge dengan benar.", "target", "challengesSolved", 1},
	{"solve_5", "Pemecah kasus", "Jawab 5 skenario berbeda dengan benar.", "puzzle", "challengesSolved", 5},
	{"solve_10", "Detektif digital", "Jawab 10 skenario berbeda dengan benar.", "search", "challengesSolved", 10},
	{"first_report", "Pelapor waspada", "Kirim 1 laporan penipuan.", "flag", "reports", 1},
	{"guide_1", "Siap tanggap", "Selesaikan 1 checklist Safety Guide.", "shield", "guidesCompleted", 1},
	{"guide_all", "Pakar respons insiden", "Selesaikan semua checklist Safety Guide.", "award", "guidesCompleted", 4},
	{"level_3", "Naik kelas", "Capai level 3.", "trending", "level", 3},
	{"level_5", "Penjaga tepercaya", "Capai level 5.", "star", "level", 5},
}

func (s Stats) Value(metric string) int {
	switch metric {
	case "scans":
		return s.Scans
	case "challengesSolved":
		return s.ChallengesSolved
	case "reports":
		return s.Reports
	case "guidesCompleted":
		return s.GuidesCompleted
	case "level":
		return s.Level
	}
	return s.XP
}

func Unlocked(s Stats) []string {
	keys := []string{}
	for _, b := range Badges {
		if s.Value(b.Metric) >= b.Target {
			keys = append(keys, b.Key)
		}
	}
	return keys
}
