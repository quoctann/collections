// Package postgres stores media records in Postgres.
package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/quoctann/collections/server/internal/media/adapter/postgres/db"
	"github.com/quoctann/collections/server/internal/media/app"
)

type Repository struct{ q *db.Queries }

var _ app.Repository = (*Repository)(nil)

func NewRepository(pool *pgxpool.Pool) *Repository { return &Repository{q: db.New(pool)} }

func (r *Repository) Create(ctx context.Context, m app.Media) error {
	err := r.q.CreateMedia(ctx, db.CreateMediaParams{
		ID:         m.ID,
		StorageKey: m.StorageKey,
		MimeType:   m.MimeType,
		Size:       m.Size,
		Width:      int32(m.Width),
		Height:     int32(m.Height),
	})
	if err != nil {
		return fmt.Errorf("create media: %w", err)
	}

	return nil
}

func (r *Repository) Find(ctx context.Context, id string) (app.Media, error) {
	row, err := r.q.FindMedia(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return app.Media{}, app.ErrNotFound
	}

	if err != nil {
		return app.Media{}, fmt.Errorf("find media: %w", err)
	}

	return app.Media{
		ID:         row.ID,
		StorageKey: row.StorageKey,
		MimeType:   row.MimeType,
		Size:       row.Size,
		Width:      int(row.Width),
		Height:     int(row.Height),
		CreatedAt:  row.CreatedAt,
	}, nil
}
