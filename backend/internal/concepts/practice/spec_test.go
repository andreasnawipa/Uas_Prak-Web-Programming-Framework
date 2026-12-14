package practice_test

// Nama subtest mengikuti klausul yang diperiksa: Aksi/requires_... atau Aksi/effects_...

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/testdb"
)

func TestSpec(t *testing.T) {
	ctx := context.Background()
	s := practice.New(testdb.Open(t))
	in := practice.Input{Title: "SMS undian", Description: "Anda diminta mengirim uang lewat SMS.", CategoryID: "c", Difficulty: "EASY",
		Explanation: "Undian resmi tidak meminta biaya.", Options: []practice.OptionInput{{Text: "Abaikan", IsCorrect: true}, {Text: "Transfer"}}}
	sc, err := s.Save(ctx, "", in)
	if err != nil {
		t.Fatal(err)
	}
	cases := map[string]func() bool{
		"Save/requires_one_correct_option": func() bool {
			bad := in
			bad.Options = []practice.OptionInput{{Text: "A"}, {Text: "B"}}
			_, err := s.Save(ctx, "", bad)
			return err != nil
		},
		"Save/requires_existing_scenario": func() bool { _, err := s.Save(ctx, "tidak-ada", in); return err != nil },
		"Answer/requires_own_option": func() bool {
			_, _, err := s.Answer(ctx, "u", sc.ID, "lain", func(string) int { return 10 })
			return err != nil
		},
		"Delete/requires_existing_scenario": func() bool { return s.Delete(ctx, "tidak-ada") != nil },
	}
	for name, check := range cases {
		t.Run(name, func(t *testing.T) {
			if !check() {
				t.Fail()
			}
		})
	}
}
