// Package postgres opens the connection pool and runs migrations.
package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"

	"github.com/quoctann/collections/server/internal/platform/config"
	"github.com/quoctann/collections/server/migrations"
)

func Open(ctx context.Context, c config.Database) (*pgxpool.Pool, error) {
	settings, err := pgxpool.ParseConfig(c.URL())
	if err != nil {
		return nil, fmt.Errorf("read postgres settings: %w", err)
	}

	settings.MaxConns = c.MaxConns
	settings.ConnConfig.Tracer = tracer{}

	pool, err := pgxpool.NewWithConfig(ctx, settings)
	if err != nil {
		return nil, fmt.Errorf("open postgres: %w", err)
	}

	return pool, nil
}

// Migrate runs the missing migrations and returns the names of those it ran. A lock keeps two
// processes from migrating at the same time.
func Migrate(ctx context.Context, pool *pgxpool.Pool) ([]string, error) {
	db := stdlib.OpenDBFromPool(pool)
	defer func() { _ = db.Close() }()

	locker, err := newLocker()
	if err != nil {
		return nil, err
	}

	provider, err := goose.NewProvider(goose.DialectPostgres, db, migrations.Files, goose.WithSessionLocker(locker))
	if err != nil {
		return nil, fmt.Errorf("read migrations: %w", err)
	}

	results, err := provider.Up(ctx)
	if err != nil {
		return nil, fmt.Errorf("migrate: %w", err)
	}

	names := make([]string, 0, len(results))
	for _, r := range results {
		names = append(names, r.Source.Path)
	}

	return names, nil
}

// InTx runs fn in a transaction, committed only when fn returns nil.
func InTx(ctx context.Context, pool *pgxpool.Pool, fn func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, pool, fn)
}

// Violates reports whether err comes from breaking the named constraint.
func Violates(err error, constraint string) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.ConstraintName == constraint
}

// NotFound turns "no rows" into missing, the error the feature has for it. Any other error keeps its
// cause and says which action failed.
func NotFound(err, missing error, action string) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return missing
	}

	return fmt.Errorf("%s: %w", action, err)
}
