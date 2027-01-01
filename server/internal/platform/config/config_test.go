package config_test

import (
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/quoctann/collections/server/internal/platform/config"
)

func TestDatabaseURL_KeepsSpecialCharacters(t *testing.T) {
	c := config.Database{
		Host:     "db.local",
		Port:     "5433",
		User:     "app",
		Password: `p@ss:w/rd?#1 x%&$"`,
		Name:     "collections",
		SSLMode:  "disable",
	}

	parsed, err := pgxpool.ParseConfig(c.URL())
	if err != nil {
		t.Fatal(err)
	}

	got := parsed.ConnConfig
	if got.Host != c.Host || got.Port != 5433 || got.User != c.User || got.Password != c.Password ||
		got.Database != c.Name {
		t.Errorf("connects as %q with %q to %s:%d/%s", got.User, got.Password, got.Host, got.Port, got.Database)
	}
}

func TestLoad_DatabaseNeedsOnlyAPassword(t *testing.T) {
	for _, name := range []string{"HOST", "PORT", "USER", "NAME", "SSL_MODE", "MAX_CONNS"} {
		t.Setenv("DATABASE_"+name, "") // puts back what this machine had when the test ends

		if err := os.Unsetenv("DATABASE_" + name); err != nil {
			t.Fatal(err)
		}
	}

	t.Setenv("DATABASE_PASSWORD", "x")

	c, err := config.Load[config.Database]()
	if err != nil {
		t.Fatal(err)
	}

	if c.Host != "localhost" || c.Port != "5432" || c.User != "postgres" || c.Name != "collections" ||
		c.SSLMode != "disable" {
		t.Errorf("defaults = %+v", c)
	}
}

func TestLoad_NamesTheMissingVariable(t *testing.T) {
	t.Setenv("DATABASE_PASSWORD", "")

	_, err := config.Load[config.Database]()
	if err == nil || !strings.Contains(err.Error(), "DATABASE_PASSWORD") {
		t.Errorf("err = %v, want it to name DATABASE_PASSWORD", err)
	}
}

func TestLoad_ServerReadsEveryGroup(t *testing.T) {
	for name, value := range map[string]string{
		"DATABASE_PASSWORD": "x",
		"PUBLIC_URL":        "http://localhost:5173",
		"S3_ENDPOINT":       "http://localhost:9000",
		"S3_BUCKET":         "collections",
		"S3_ACCESS_KEY":     "key",
		"S3_SECRET_KEY":     "secret",
	} {
		t.Setenv(name, value)
	}

	c, err := config.Load[config.Server]()
	if err != nil {
		t.Fatal(err)
	}

	if c.Database.Password != "x" || c.S3.Bucket != "collections" {
		t.Errorf("config = %+v", c)
	}
}
