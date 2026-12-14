package api

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/golang-jwt/jwt/v5"

	"trustguard/backend/internal/concepts/accounts"
	"trustguard/backend/internal/platform"
	"trustguard/backend/internal/syncs"
)

type Config struct {
	JWTSecret      []byte
	FrontendOrigin string
	SecureCookie   bool
	TrustProxy     bool
}

type Server struct {
	app    *syncs.App
	cfg    Config
	limits *limiter
	ping   func(context.Context) error
}

const (
	cookieName = "tg_session"
	sessionTTL = 8 * time.Hour
)

func New(app *syncs.App, cfg Config, ping func(context.Context) error) http.Handler {
	s := &Server{app, cfg, newLimiter(), ping}
	r := chi.NewRouter()
	r.Use(middleware.Recoverer, s.secure)
	r.Get("/healthz", s.health)
	r.Route("/api/v1", func(r chi.Router) {
		r.Post("/register", created(s.register))
		r.Post("/auth/login", ok(s.login))
		r.Post("/auth/logout", ok(s.logout))
		r.Group(func(r chi.Router) {
			r.Use(s.requireUser)
			s.userRoutes(r)
			r.Route("/admin", func(r chi.Router) {
				r.Use(requireAdmin)
				s.adminRoutes(r)
			})
		})
	})
	return r
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if s.ping(ctx) != nil {
		writeJSON(w, 503, map[string]string{"status": "unavailable"})
		return
	}
	writeJSON(w, 200, map[string]string{"status": "ok"})
}

// secure memasang header keamanan dan perlindungan CSRF berbasis Origin.
func (s *Server) secure(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-store")
		// Di Vercel, request datang sebagai /api/... sehingga diarahkan ke /api/v1/...
		if p := r.URL.Path; strings.HasPrefix(p, "/api/") && !strings.HasPrefix(p, "/api/v1/") {
			r.URL.Path = "/api/v1/" + strings.TrimPrefix(p, "/api/")
			r.URL.RawPath = ""
		}
		safe := r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions
		if o := r.Header.Get("Origin"); !safe && o != "" && o != s.cfg.FrontendOrigin && o != "https://"+r.Host && o != "https://"+r.Header.Get("X-Forwarded-Host") {
			writeError(w, platform.Fail(403, "BAD_ORIGIN", "Permintaan ditolak karena asal (origin) tidak cocok."))
			return
		}
		// Semua ID di path pendek; segmen yang terlalu panjang langsung ditolak.
		if slices.ContainsFunc(strings.Split(r.URL.Path, "/"), func(part string) bool { return len(part) > 64 }) {
			writeError(w, platform.NotFound("Data"))
			return
		}
		next.ServeHTTP(w, r)
	})
}

type ctxKey struct{}

func current(r *http.Request) accounts.User { return r.Context().Value(ctxKey{}).(accounts.User) }

var errUnauthenticated = platform.Fail(401, "UNAUTHENTICATED", "Silakan login terlebih dahulu.")

// requireUser membaca ulang pengguna dari database agar suspend dan ganti role langsung berlaku.
func (s *Server) requireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie(cookieName)
		if err != nil {
			writeError(w, errUnauthenticated)
			return
		}
		var claims jwt.RegisteredClaims
		_, err = jwt.ParseWithClaims(c.Value, &claims, func(*jwt.Token) (any, error) { return s.cfg.JWTSecret, nil },
			jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
		if err != nil {
			writeError(w, errUnauthenticated)
			return
		}
		u, err := s.app.Accounts.Get(r.Context(), claims.Subject)
		if err != nil || u.Status != accounts.Active {
			writeError(w, errUnauthenticated)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, u)))
	})
}

func requireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if current(r).Role != accounts.RoleAdmin {
			writeError(w, platform.Fail(403, "FORBIDDEN", "Anda tidak memiliki akses."))
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) setCookie(w http.ResponseWriter, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: value, Path: "/", MaxAge: maxAge, HttpOnly: true, Secure: s.cfg.SecureCookie, SameSite: http.SameSiteLaxMode})
}

func (s *Server) ip(r *http.Request) string { return clientIP(r, s.cfg.TrustProxy) }