// Package postgres stores users and sessions in Postgres.
package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/quoctann/collections/server/internal/auth/adapter/postgres/db"
	"github.com/quoctann/collections/server/internal/auth/app"
	"github.com/quoctann/collections/server/internal/platform/postgres"
)

type Repository struct {
	pool *pgxpool.Pool
	q    *db.Queries
}

var _ app.Repository = (*Repository)(nil)

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{
		pool: pool,
		q:    db.New(pool),
	}
}

func (r *Repository) FindUser(ctx context.Context, username string) (app.User, error) {
	row, err := r.q.FindUser(ctx, username)
	if err != nil {
		return app.User{}, translate(err, app.ErrUserNotFound, "find user")
	}

	return app.User{
		ID:           row.ID,
		Username:     row.Username,
		PasswordHash: row.PasswordHash,
	}, nil
}

func (r *Repository) CreateUser(ctx context.Context, u app.User) error {
	err := r.q.CreateUser(ctx, db.CreateUserParams{
		ID:           u.ID,
		Username:     u.Username,
		PasswordHash: u.PasswordHash,
	})
	if postgres.Violates(err, "users_username_key") {
		return app.ErrUserExists
	}

	if err != nil {
		return fmt.Errorf("create user: %w", err)
	}

	return nil
}

func (r *Repository) SetPassword(ctx context.Context, username, hash string) error {
	return postgres.InTx(ctx, r.pool, func(tx pgx.Tx) error {
		q := r.q.WithTx(tx)

		id, err := q.SetPassword(ctx, db.SetPasswordParams{
			Username:     username,
			PasswordHash: hash,
		})
		if err != nil {
			return translate(err, app.ErrUserNotFound, "set password")
		}

		if err := q.DeleteUserSessions(ctx, id); err != nil {
			return fmt.Errorf("end sessions: %w", err)
		}

		return nil
	})
}

// CreateSession also clears expired sessions: sign-ins are rare, so no separate job is needed.
func (r *Repository) CreateSession(
	ctx context.Context,
	tokenHash []byte,
	userID uuid.UUID,
	now, expiresAt time.Time,
) error {
	if err := r.q.DeleteExpiredSessions(ctx, now); err != nil {
		return fmt.Errorf("clear expired sessions: %w", err)
	}

	if err := r.q.CreateSession(
		ctx,
		db.CreateSessionParams{
			TokenHash: tokenHash,
			UserID:    userID,
			ExpiresAt: expiresAt,
		},
	); err != nil {
		return fmt.Errorf("create session: %w", err)
	}

	return nil
}

func (r *Repository) FindSession(ctx context.Context, tokenHash []byte, now time.Time) (app.User, error) {
	row, err := r.q.FindSession(ctx, db.FindSessionParams{
		TokenHash: tokenHash,
		At:        now,
	})
	if err != nil {
		return app.User{}, translate(err, app.ErrUnauthorized, "find session")
	}

	return app.User{
		ID:       row.ID,
		Username: row.Username,
	}, nil
}

func (r *Repository) DeleteSession(ctx context.Context, tokenHash []byte) error {
	if err := r.q.DeleteSession(ctx, tokenHash); err != nil {
		return fmt.Errorf("delete session: %w", err)
	}

	return nil
}

func translate(err, missing error, action string) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return missing
	}

	return fmt.Errorf("%s: %w", action, err)
}
