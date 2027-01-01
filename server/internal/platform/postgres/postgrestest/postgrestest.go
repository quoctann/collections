// Package postgrestest gives each test a migrated database of its own on the Postgres in server/.env.
package postgrestest

import (
	"context"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/quoctann/collections/server/internal/platform/config"
	"github.com/quoctann/collections/server/internal/platform/config/configtest"
	"github.com/quoctann/collections/server/internal/platform/postgres"
	"github.com/quoctann/collections/server/internal/platform/postgres/tempdb"
)

// New skips the test under -short. The database is removed when the test ends, also when it fails.
func New(t *testing.T) *pgxpool.Pool {
	t.Helper()

	if testing.Short() {
		t.Skip("needs Postgres")
	}

	ctx := context.Background()

	temp, drop, err := tempdb.New(ctx, configtest.Load[config.Database](t), "collections_test")
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		if err := drop(ctx); err != nil {
			t.Error(err)
		}
	})

	pool, err := postgres.Open(ctx, temp)
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(pool.Close)

	if _, err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}

	return pool
}
