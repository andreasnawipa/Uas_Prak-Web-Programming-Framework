// Command api menjalankan server TrustGuard.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"trustguard/backend/internal/api"
	"trustguard/backend/internal/db"
	"trustguard/backend/internal/integrations/safebrowsing"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/syncs"
	"trustguard/backend/migrations"
)

func main() {
	if err := run(); err != nil {
		slog.Error("server berhenti", "error", err)
		os.Exit(1)
	}
}

func run() error {
	secret := os.Getenv("JWT_SECRET")
	if len(secret) < 32 {
		return errors.New("JWT_SECRET wajib diisi, minimal 32 karakter")
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	pool, err := db.Open(ctx, os.Getenv("DATABASE_URL"), migrations.FS)
	if err != nil {
		return err
	}
	defer pool.Close()
	app := syncs.New(pool, platform.Env("UPLOAD_DIR", "uploads"), platform.AppClock(), safebrowsing.Client{Key: os.Getenv("SAFE_BROWSING_API_KEY")})
	origin := platform.Env("FRONTEND_ORIGIN", "http://localhost:3000")
	srv := &http.Server{
		Addr: ":" + platform.Env("PORT", "8080"),
		Handler: api.New(app, api.Config{JWTSecret: []byte(secret), FrontendOrigin: origin,
			SecureCookie: platform.Env("COOKIE_SECURE", "true") != "false", TrustProxy: os.Getenv("TRUST_PROXY") == "true"}, pool.Ping),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       20 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdown)
	}()
	slog.Info("server berjalan", "addr", srv.Addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
