// Package tempdb makes short-lived databases on a Postgres that is already running, for tests and
// for writing migrations. The databases of other apps on that server are never touched.
package tempdb

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/quoctann/collections/server/internal/platform/config"
)

// maintenance is a database every Postgres has. Creating another one needs a connection to start from.
const maintenance = "postgres"

// New creates an empty database called prefix_<random> next to the one in c. It returns the settings
// to reach it, and a function that removes that database and nothing else.
func New(ctx context.Context, c config.Database, prefix string) (config.Database, func(context.Context) error, error) {
	suffix := make([]byte, 6)
	_, _ = rand.Read(suffix) // never fails: crypto/rand stops the program instead

	temp := c
	temp.Name = prefix + "_" + hex.EncodeToString(suffix)
	name := pgx.Identifier{temp.Name}.Sanitize()

	if err := run(ctx, c, "CREATE DATABASE "+name); err != nil {
		return config.Database{}, nil, fmt.Errorf("create database %s: %w", temp.Name, err)
	}

	drop := func(ctx context.Context) error {
		if err := run(ctx, c, "DROP DATABASE "+name+" WITH (FORCE)"); err != nil {
			return fmt.Errorf("drop database %s: %w", temp.Name, err)
		}

		return nil
	}

	return temp, drop, nil
}

func run(ctx context.Context, c config.Database, sql string) (err error) {
	c.Name = maintenance

	conn, err := pgx.Connect(ctx, c.URL())
	if err != nil {
		return err
	}

	defer func() { err = errors.Join(err, conn.Close(ctx)) }()

	_, err = conn.Exec(ctx, sql)

	return err
}
