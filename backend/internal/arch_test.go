package internal_test

import (
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"strings"
	"testing"
)

// Aturan arsitektur: concept tidak boleh mengimpor concept lain, syncs, atau api.
func TestConceptsAreIndependent(t *testing.T) {
	const prefix = "trustguard/backend/internal/"
	err := filepath.WalkDir("concepts", func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return err
		}
		own := strings.Split(filepath.ToSlash(path), "/")[1]
		file, err := parser.ParseFile(token.NewFileSet(), path, nil, parser.ImportsOnly)
		if err != nil {
			return err
		}
		for _, imp := range file.Imports {
			p := strings.Trim(imp.Path.Value, `"`)
			rest, internal := strings.CutPrefix(p, prefix)
			if !internal || rest == "platform" || rest == "urlcheck" || rest == "seeddata" || strings.HasPrefix(rest, "concepts/"+own) {
				continue
			}
			t.Errorf("%s mengimpor %s", path, p)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}
