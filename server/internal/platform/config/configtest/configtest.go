// Package configtest gives tests the settings of the infrastructure that is already running.
package configtest

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"

	"github.com/joho/godotenv"

	"github.com/quoctann/collections/server/internal/platform/config"
)

// Load reads the same variables as the app. Go runs a test inside the folder of its package, so this
// also looks for server/.env. Variables that are already set win.
func Load[T any](t *testing.T) T {
	t.Helper()

	if err := godotenv.Load(filepath.Join(moduleRoot(t), ".env")); err != nil && !errors.Is(err, fs.ErrNotExist) {
		t.Fatal(err)
	}

	c, err := config.Load[T]()
	if err != nil {
		t.Fatalf("%v\nFill in server/.env, or run `go test -short` to skip tests that need Postgres and S3.", err)
	}

	return c
}

func moduleRoot(t *testing.T) string {
	t.Helper()

	dir, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}

	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir
		}

		parent := filepath.Dir(dir)
		if parent == dir {
			t.Fatal("go.mod not found")
		}

		dir = parent
	}
}
