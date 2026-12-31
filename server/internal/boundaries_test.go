// Package internal_test guards the boundaries described in docs/architecture.md.
package internal_test

import (
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

const module = "github.com/quoctann/collections/server/internal/"

// Every folder here is a feature, except platform and webui. A new feature is covered without
// changing anything: it may use platform and itself, nothing else. Only cmd/app joins features.
func TestImports_StayInsideTheirFeature(t *testing.T) {
	files := token.NewFileSet()
	checked := 0

	err := filepath.WalkDir(".", func(path string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() || !strings.HasSuffix(path, ".go") {
			return err
		}

		owner, _, nested := strings.Cut(filepath.ToSlash(path), "/")
		if !nested {
			return nil
		}

		file, err := parser.ParseFile(files, path, nil, parser.ImportsOnly)
		if err != nil {
			return err
		}

		checked++

		for _, spec := range file.Imports {
			address, err := strconv.Unquote(spec.Path.Value)
			if err != nil {
				return err
			}

			inside, found := strings.CutPrefix(address, module)
			if !found {
				continue
			}

			if used, _, _ := strings.Cut(inside, "/"); used != owner && used != "platform" {
				t.Errorf("%s: %s must not import %s; let cmd/app connect them", path, owner, used)
			}
		}

		return nil
	})
	if err != nil {
		t.Fatal(err)
	}

	if checked == 0 {
		t.Fatal("no file was checked")
	}
}
