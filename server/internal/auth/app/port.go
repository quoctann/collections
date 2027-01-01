package app

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
)

// What the stores answer when there is nothing to return, or no room for it.
var (
	ErrUserExists   = errors.New("username is taken")
	ErrUserNotFound = errors.New("user not found")
	ErrUnauthorized = errors.New("not signed in")
)

// UserStore returns ErrUserNotFound and ErrUserExists.
type UserStore interface {
	FindUser(ctx context.Context, username string) (User, error)
	CreateUser(ctx context.Context, user User) error
	// SetPassword also ends every session of the user, in one step: no old session may outlive the password.
	SetPassword(ctx context.Context, username, hash string) error
}

// SessionStore returns ErrUnauthorized when there is no live session.
type SessionStore interface {
	CreateSession(ctx context.Context, tokenHash []byte, userID uuid.UUID, now, expiresAt time.Time) error
	FindSession(ctx context.Context, tokenHash []byte, now time.Time) (User, error)
	DeleteSession(ctx context.Context, tokenHash []byte) error
}
