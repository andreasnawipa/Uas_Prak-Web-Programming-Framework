// Package api berisi lapisan HTTP yang tipis: baca input, panggil sync/concept, tulis response.
package api

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"trustguard/backend/internal/platform"
)

const maxJSON = 1_000_000

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

type handler func(w http.ResponseWriter, r *http.Request) (any, error)

// handle membentuk response yang konsisten. POST yang membuat data memakai created().
func handle(status int, h handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		data, err := h(w, r)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, status, map[string]any{"success": true, "data": data})
	}
}

func ok(h handler) http.HandlerFunc      { return handle(http.StatusOK, h) }
func created(h handler) http.HandlerFunc { return handle(http.StatusCreated, h) }

func writeError(w http.ResponseWriter, err error) {
	var e *platform.Error
	if !errors.As(err, &e) {
		slog.Error("unhandled error", "error", err)
		e = platform.Fail(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server. Silakan coba lagi.")
	}
	body := map[string]any{"code": e.Code, "message": e.Message}
	if e.Fields != nil {
		body["details"] = map[string]any{"fieldErrors": e.Fields, "formErrors": []string{}}
	}
	writeJSON(w, e.Status, map[string]any{"success": false, "error": body})
}

func decodeBytes(b []byte, v any) error {
	if json.Unmarshal(b, v) != nil {
		return platform.Fail(400, "INVALID_JSON", "Body permintaan bukan JSON yang valid.")
	}
	return nil
}

func readBody(w http.ResponseWriter, r *http.Request) ([]byte, error) {
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxJSON))
	if err != nil {
		return nil, platform.Fail(413, "PAYLOAD_TOO_LARGE", "Ukuran permintaan terlalu besar.")
	}
	return b, nil
}

func body[T any](w http.ResponseWriter, r *http.Request) (T, error) {
	var v T
	b, err := readBody(w, r)
	if err != nil {
		return v, err
	}
	return v, decodeBytes(b, &v)
}

// ── Query string ──

type query struct {
	v url.Values
	c platform.Check
}

func newQuery(r *http.Request) query { return query{r.URL.Query(), platform.Check{}} }

func (q query) text(key string, max int) string {
	s := strings.TrimSpace(q.v.Get(key))
	q.c.Require(len([]rune(s)) <= max, key, "Terlalu panjang")
	return s
}

func (q query) enum(key string, allowed []string) string {
	s := q.v.Get(key)
	q.c.Require(s == "" || slices.Contains(allowed, s), key, "Nilai tidak dikenal")
	return s
}

func (q query) number(key string, def, min, max int) int {
	s := q.v.Get(key)
	if s == "" {
		return def
	}
	n, err := strconv.Atoi(s)
	q.c.Require(err == nil && n >= min && n <= max, key, "Angka di luar batas")
	return n
}

func (q query) page() platform.Page {
	return platform.Page{Number: q.number("page", 1, 1, 100000), Size: q.number("pageSize", 10, 1, 50)}
}

// ── Rate limit (in-memory, cukup untuk satu instance) ──

type bucket struct {
	count int
	reset time.Time
}

type limiter struct {
	mu      sync.Mutex
	buckets map[string]*bucket
}

func newLimiter() *limiter { return &limiter{buckets: map[string]*bucket{}} }

func (l *limiter) check(key string, limit int, window time.Duration) error {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	if len(l.buckets) > 5000 {
		for k, b := range l.buckets {
			if !b.reset.After(now) {
				delete(l.buckets, k)
			}
		}
	}
	b := l.buckets[key]
	if b == nil || !b.reset.After(now) {
		l.buckets[key] = &bucket{1, now.Add(window)}
		return nil
	}
	b.count++
	if b.count > limit {
		wait := int(b.reset.Sub(now).Seconds()) + 1
		return platform.Fail(429, "RATE_LIMITED", "Terlalu banyak permintaan. Coba lagi dalam "+strconv.Itoa(wait)+" detik.")
	}
	return nil
}

// clientIP hanya mempercayai X-Forwarded-For bila server berada di belakang proxy tepercaya.
func clientIP(r *http.Request, trustProxy bool) string {
	if fwd := r.Header.Get("X-Forwarded-For"); trustProxy && fwd != "" {
		parts := strings.Split(fwd, ",")
		return strings.TrimSpace(parts[len(parts)-1])
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}
