// Package postgrestest starts a migrated Postgres in a container.
package postgrestest

import (
	"context"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/testcontainers/testcontainers-go"
	container "github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/quoctann/collections/server/internal/platform/postgres"
)

// New skips the test under -short.
func New(t *testing.T) *pgxpool.Pool {
	t.Helper()

	if testing.Short() {
		t.Skip("needs a Postgres container")
	}

	ctx := context.Background()
	c, err := container.Run(ctx, "postgres:17-alpine", container.BasicWaitStrategies())
	testcontainers.CleanupContainer(t, c)

	if err != nil {
		t.Fatal(err)
	}

	url, err := c.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		t.Fatal(err)
	}

	pool, err := postgres.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(pool.Close)

	if _, err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}

	return pool
}
