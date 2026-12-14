package syncs

import (
	"context"
	"errors"
	"slices"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/concepts/categories"
	"trustguard/backend/internal/concepts/practice"
	"trustguard/backend/internal/concepts/reporting"
	"trustguard/backend/internal/concepts/scanning"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/seeddata"
)

// Seed mengisi data awal. Aman dijalankan berulang: data yang sudah ada dilewati.
func (a *App) Seed(ctx context.Context, adminEmail, adminPassword string) error {
	existing, err := a.Categories.List(ctx)
	if err != nil {
		return err
	}
	bySlug := map[string]string{}
	for _, c := range existing {
		bySlug[c.Slug] = c.ID
	}
	for _, c := range seeddata.Categories() {
		if bySlug[c.Slug] != "" {
			continue
		}
		made, err := a.Categories.Create(ctx, categories.Input{Slug: c.Slug, Name: c.Name, Description: c.Description})
		if err != nil {
			return err
		}
		bySlug[c.Slug] = made.ID
	}

	rules, err := a.Scanning.Rules(ctx, "", "", nil)
	if err != nil {
		return err
	}
	for _, r := range seeddata.Rules() {
		if slices.ContainsFunc(rules, func(x scanning.RuleRow) bool { return x.Name == r.Name }) {
			continue
		}
		if _, err := a.Scanning.CreateRule(ctx, scanning.RuleInput{Name: r.Name, Category: r.Category, Type: r.Type, Pattern: r.Pattern,
			Severity: r.Severity, Weight: r.Weight, Explanation: r.Explanation}); err != nil {
			return errors.Join(errors.New("aturan: "+r.Name), err)
		}
	}

	scenarios, err := a.Practice.All(ctx)
	if err != nil {
		return err
	}
	for _, s := range seeddata.Scenarios() {
		if slices.ContainsFunc(scenarios, func(x practice.Scenario) bool { return x.Title == s.Title }) {
			continue
		}
		in := practice.Input{Title: s.Title, Description: s.Description, CategoryID: bySlug[s.Category], Difficulty: s.Difficulty, Explanation: s.Explanation}
		for _, o := range s.Options {
			in.Options = append(in.Options, practice.OptionInput{Text: o.Text, IsCorrect: o.IsCorrect, Feedback: o.Feedback})
		}
		if _, err := a.Practice.Save(ctx, "", in); err != nil {
			return errors.Join(errors.New("skenario: "+s.Title), err)
		}
	}

	if adminEmail == "" && adminPassword == "" {
		return nil
	}
	_, err = a.Accounts.Register(ctx, "Administrator", adminEmail, adminPassword, adminPassword, accounts.RoleAdmin)
	var e *platform.Error
	if errors.As(err, &e) && e.Code == "EMAIL_TAKEN" {
		return nil
	}
	return err
}

// SeedDemo membuat akun contoh (anggota) beserta aktivitasnya. Aman diulang.
func (a *App) SeedDemo(ctx context.Context, password string) error {
	for _, d := range []struct{ name, email, role string }{
		{"Sari Demo", "sari@demo.local", accounts.RoleUser},
	} {
		u, err := a.Accounts.Register(ctx, d.name, d.email, password, password, d.role)
		var e *platform.Error
		if errors.As(err, &e) && e.Code == "EMAIL_TAKEN" {
			continue
		}
		if err != nil {
			return err
		}
		if _, err := a.SaveScan(ctx, u.ID, SaveScanInput{Title: "SMS hadiah", Text: "Selamat, Anda menang undian! Segera transfer biaya admin dan kirim kode OTP ke https://bit.ly/demo"}); err != nil {
			return err
		}
		cats, err := a.ActiveCategories(ctx)
		if err != nil || len(cats) == 0 {
			return errors.Join(errors.New("kategori belum ada"), err)
		}
		if _, err := a.SubmitReport(ctx, reporting.Draft{UserID: u.ID, CategoryID: cats[0].ID, Title: "Pesan undian palsu",
			Description: "Contoh laporan: pengirim meminta biaya administrasi untuk mencairkan hadiah.", IncidentDate: "2026-11-20"}); err != nil {
			return err
		}
	}
	return nil
}
