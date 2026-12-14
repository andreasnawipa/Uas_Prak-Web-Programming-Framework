package practice_test

import (
	"context"
	"testing"

	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/testdb"
)

var ctx = context.Background()

func input() practice.Input {
	return practice.Input{Title: "Pesan bank palsu", Description: "Kamu menerima pesan yang meminta kode OTP.", CategoryID: "kategori-1",
		Difficulty: "EASY", Explanation: "Kode OTP tidak boleh diberikan.",
		Options: []practice.OptionInput{{Text: "Kirim OTP"}, {Text: "Abaikan dan lapor", IsCorrect: true}}}
}

func setup(t *testing.T) (*practice.Service, practice.Scenario, []practice.Option) {
	s := practice.New(testdb.Open(t))
	sc, err := s.Save(ctx, "", input())
	if err != nil {
		t.Fatal(err)
	}
	_, opts, err := s.Get(ctx, sc.ID)
	if err != nil {
		t.Fatal(err)
	}
	return s, sc, opts
}

func xp(string) int { return 10 }

func TestCheckRequiresExactlyOneCorrect(t *testing.T) {
	in := input()
	in.Options[0].IsCorrect = true
	if practice.Check(&in) == nil {
		t.Fatal("dua jawaban benar harus ditolak")
	}
	in = input()
	in.Options = in.Options[:1]
	if practice.Check(&in) == nil {
		t.Fatal("satu pilihan harus ditolak")
	}
}

func TestXPOnlyForFirstCorrectAnswer(t *testing.T) {
	s, sc, opts := setup(t)
	first, got, err := s.Answer(ctx, "u1", sc.ID, opts[1].ID, xp)
	if err != nil || !first.Correct || got != 10 {
		t.Fatal(first, got, err)
	}
	_, again, err := s.Answer(ctx, "u1", sc.ID, opts[1].ID, xp)
	if err != nil || again != 0 {
		t.Fatal(again, err)
	}
}

func TestWrongAnswerAndForeignOption(t *testing.T) {
	s, sc, opts := setup(t)
	out, got, err := s.Answer(ctx, "u1", sc.ID, opts[0].ID, xp)
	if err != nil || out.Correct || got != 0 || out.CorrectID != opts[1].ID {
		t.Fatal(out, got, err)
	}
	if _, _, err := s.Answer(ctx, "u1", sc.ID, "bukan-pilihan", xp); err == nil {
		t.Fatal("pilihan asing harus ditolak")
	}
}

func TestInactiveScenarioCannotBeAnswered(t *testing.T) {
	s, sc, opts := setup(t)
	in, off := input(), false
	in.IsActive = &off
	in.Options[0].ID, in.Options[1].ID = opts[0].ID, opts[1].ID
	if _, err := s.Save(ctx, sc.ID, in); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.Answer(ctx, "u1", sc.ID, opts[1].ID, xp); err == nil {
		t.Fatal("skenario nonaktif harus ditolak")
	}
}

func TestUpdateKeepsExistingOptionIDs(t *testing.T) {
	s, sc, opts := setup(t)
	in := input()
	in.Options[1].ID = opts[1].ID
	if _, err := s.Save(ctx, sc.ID, in); err != nil {
		t.Fatal(err)
	}
	_, after, err := s.Get(ctx, sc.ID)
	if err != nil || len(after) != 2 || after[1].ID != opts[1].ID || after[0].ID == opts[0].ID {
		t.Fatal(after, err)
	}
}
