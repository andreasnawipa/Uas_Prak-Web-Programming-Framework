// Package seeddata memuat data awal yang diekspor dari versi lama.
package seeddata

import (
	_ "embed"
	"encoding/json"
)

//go:embed categories.json
var categories []byte

//go:embed rules.json
var rules []byte

//go:embed scenarios.json
var scenarios []byte

//go:embed guides.json
var guides []byte

type Category struct{ Slug, Name, Description string }

type Rule struct {
	Name, Category, Type, Pattern, Severity, Explanation string
	Weight                                               int
}

type Option struct {
	Text      string
	IsCorrect bool
	Feedback  *string
}

type Scenario struct {
	Title, Description, Category, Difficulty, Explanation string
	Options                                               []Option
}

type Guide struct {
	ID    string
	Items []struct{ ID string }
}

func load[T any](raw []byte) []T {
	var out []T
	if err := json.Unmarshal(raw, &out); err != nil {
		panic(err)
	}
	return out
}

func Categories() []Category { return load[Category](categories) }
func Rules() []Rule          { return load[Rule](rules) }
func Scenarios() []Scenario  { return load[Scenario](scenarios) }
func Guides() []Guide        { return load[Guide](guides) }
