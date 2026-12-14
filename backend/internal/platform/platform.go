// Package platform berisi alat bantu teknis tanpa aturan bisnis: error, ID, halaman, dan waktu.
package platform

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type Error struct {
	Status  int
	Code    string
	Message string
	Fields  map[string][]string
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

func Fail(status int, code, message string) *Error {
	return &Error{Status: status, Code: code, Message: message}
}

func NotFound(what string) *Error { return Fail(404, "NOT_FOUND", what+" tidak ditemukan.") }

// DB menerjemahkan error database yang umum.
func DB(err error, what string) error {
	var pg *pgconn.PgError
	switch {
	case err == nil:
		return nil
	case errors.Is(err, pgx.ErrNoRows):
		return NotFound(what)
	case errors.As(err, &pg) && pg.Code == "23505":
		return Fail(409, "CONFLICT", "Data dengan nilai tersebut sudah ada.")
	case errors.As(err, &pg) && pg.Code == "23503":
		return Fail(409, "CONFLICT", "Data masih terhubung dengan data lain.")
	}
	return err
}

// Check mengumpulkan pelanggaran "requires" per field.
type Check map[string][]string

func (c Check) Require(ok bool, field, message string) {
	if !ok {
		c[field] = append(c[field], message)
	}
}

func (c Check) Length(field, value string, min, max int) {
	n := utf8.RuneCountInString(value)
	c.Require(n >= min, field, fmt.Sprintf("Minimal %d karakter", min))
	c.Require(n <= max, field, fmt.Sprintf("Maksimal %d karakter", max))
}

func (c Check) Err() error {
	if len(c) == 0 {
		return nil
	}
	return &Error{Status: 422, Code: "VALIDATION_ERROR", Message: "Data yang dikirim tidak valid.", Fields: c}
}

func NewID() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}

type Page struct{ Number, Size int }

func (p Page) Limit() int32  { return int32(p.Size) }
func (p Page) Offset() int32 { return int32((p.Number - 1) * p.Size) }

type Paginated[T any] struct {
	Items      []T   `json:"items"`
	Page       int   `json:"page"`
	PageSize   int   `json:"pageSize"`
	Total      int64 `json:"total"`
	TotalPages int   `json:"totalPages"`
}

func NewPaginated[T any](items []T, total int64, p Page) Paginated[T] {
	if items == nil {
		items = []T{}
	}
	pages := max(1, int((total+int64(p.Size)-1)/int64(p.Size)))
	return Paginated[T]{items, p.Number, p.Size, total, pages}
}

// Optional mengubah string kosong menjadi NULL.
func Optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// Like membuat pola ILIKE "mengandung" dengan karakter khusus yang di-escape.
func Like(q string) *string {
	q = strings.TrimSpace(q)
	if q == "" {
		return nil
	}
	p := "%" + strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(q) + "%"
	return &p
}

// Clock menyimpan zona waktu aplikasi untuk batas harian dan grafik.
type Clock struct{ Offset time.Duration }

func (c Clock) DayKey(t time.Time) string { return t.UTC().Add(c.Offset).Format("2006-01-02") }

func (c Clock) StartOfDay(key string) (time.Time, error) {
	t, err := time.Parse("2006-01-02", key)
	return t.Add(-c.Offset), err
}

func (c Clock) StartOfToday() time.Time {
	t, _ := c.StartOfDay(c.DayKey(time.Now()))
	return t
}

func (c Clock) LastDays(n int) []string {
	out := make([]string, 0, n)
	for i := n - 1; i >= 0; i-- {
		out = append(out, c.DayKey(time.Now().Add(-time.Duration(i)*24*time.Hour)))
	}
	return out
}
