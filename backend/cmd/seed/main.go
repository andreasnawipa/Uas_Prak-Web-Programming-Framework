// Command seed mengisi data awal ke database.
package main

import (
	"context"
	"log/slog"
	"os"

	"trustguard/backend/internal/db"
	"trustguard/backend/internal/integrations/safebrowsing"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/syncs"
	"trustguard/backend/migrations"
)

func main() {
	ctx := context.Background()
	pool, err := db.Open(ctx, os.Getenv("DATABASE_URL"), migrations.FS)
	if err == nil {
		defer pool.Close()
		app := syncs.New(pool, platform.Env("UPLOAD_DIR", "uploads"), platform.AppClock(), safebrowsing.Client{})
		err = app.Seed(ctx, os.Getenv("SEED_ADMIN_EMAIL"), os.Getenv("SEED_ADMIN_PASSWORD"))
		if demo := os.Getenv("SEED_DEMO_PASSWORD"); err == nil && demo != "" {
			err = app.SeedDemo(ctx, demo)
		}
	}
	if err != nil {
		slog.Error("seed gagal", "error", err)
		os.Exit(1)
	}
	slog.Info("seed selesai")
}
