package api_test

import (
	"net/http"
	"os"
	"regexp"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"trustguard/backend/internal/api"
)

// Setiap endpoint harus tercantum di docs/openapi.yaml, dan sebaliknya.
func TestOpenAPIMatchesRoutes(t *testing.T) {
	spec, err := os.ReadFile("../../../docs/openapi.yaml")
	if err != nil {
		t.Skip("docs/openapi.yaml tidak tersedia")
	}
	documented := map[string]bool{}
	path := ""
	pathLine, method := regexp.MustCompile(`^  (/\S*):$`), regexp.MustCompile(`^    (get|post|put|patch|delete):$`)
	for _, line := range strings.Split(string(spec), "\n") {
		if m := pathLine.FindStringSubmatch(line); m != nil {
			path = m[1]
		} else if m := method.FindStringSubmatch(line); m != nil && path != "" {
			documented[strings.ToUpper(m[1])+" "+path] = true
		}
	}
	routes := api.New(nil, api.Config{}, nil).(chi.Routes)
	err = chi.Walk(routes, func(m, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		route, isAPI := strings.CutPrefix(route, "/api/v1")
		if !isAPI {
			return nil
		}
		key := m + " " + strings.TrimSuffix(route, "/")
		if !documented[key] {
			t.Error("belum didokumentasikan:", key)
		}
		delete(documented, key)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	for k := range documented {
		t.Error("ada di dokumen tetapi tidak ada di server:", k)
	}
}
