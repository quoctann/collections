// Package app holds the sign-in use cases and the ports they need.
package app

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

var (
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrUnauthorized       = errors.New("not signed in")
	ErrTooManyAttempts    = errors.New("too many attempts")
	ErrUserExists         = errors.New("username is taken")
	ErrUserNotFound       = errors.New("user not found")
	ErrWeakPassword       = errors.New("password must have at least 12 characters")
	ErrInvalidUsername    = errors.New("username must not be empty")
)

type User struct {
	ID           uuid.UUID
	Username     string
	PasswordHash string
}

// Repository returns ErrUserNotFound, ErrUserExists and ErrUnauthorized (no live session).
type Repository interface {
	FindUser(ctx context.Context, username string) (User, error)
	CreateUser(ctx context.Context, user User) error
	// SetPassword also ends every session of the user.
	SetPassword(ctx context.Context, username, hash string) error
	CreateSession(ctx context.Context, tokenHash []byte, userID uuid.UUID, now, expiresAt time.Time) error
	FindSession(ctx context.Context, tokenHash []byte, now time.Time) (User, error)
	DeleteSession(ctx context.Context, tokenHash []byte) error
}

const (
	SessionLifetime = 30 * 24 * time.Hour
	MaxFailures     = 5
	FailureWindow   = 15 * time.Minute

	minPasswordLength = 12
)

// Each password check takes about 19 MB of memory, so only a few run at once.
const maxParallelChecks = 2

type Service struct {
	repo      Repository
	now       func() time.Time
	limiter   *limiter
	checks    chan struct{}
	dummyHash string
}

func NewService(repo Repository, now func() time.Time) *Service {
	return &Service{
		repo:      repo,
		now:       now,
		limiter:   newLimiter(),
		checks:    make(chan struct{}, maxParallelChecks),
		dummyHash: hashPassword(rand.Text()),
	}
}

func (s *Service) CreateUser(ctx context.Context, username, password string) error {
	username = strings.TrimSpace(username)
	if username == "" {
		return ErrInvalidUsername
	}

	if utf8.RuneCountInString(password) < minPasswordLength {
		return ErrWeakPassword
	}

	id, err := uuid.NewV7()
	if err != nil {
		return err
	}

	return s.repo.CreateUser(ctx, User{
		ID:           id,
		Username:     username,
		PasswordHash: hashPassword(password),
	})
}

// SetPassword also signs the user out everywhere.
func (s *Service) SetPassword(ctx context.Context, username, password string) error {
	if utf8.RuneCountInString(password) < minPasswordLength {
		return ErrWeakPassword
	}

	return s.repo.SetPassword(ctx, strings.TrimSpace(username), hashPassword(password))
}

// Login returns a session token. The client is whoever is trying, usually an IP address.
func (s *Service) Login(ctx context.Context, username, password, client string) (string, User, error) {
	if !s.limiter.take(client, s.now()) {
		return "", User{}, ErrTooManyAttempts
	}

	user, err := s.repo.FindUser(ctx, strings.TrimSpace(username))

	known := err == nil
	if !known {
		if !errors.Is(err, ErrUserNotFound) {
			return "", User{}, err
		}

		// Check something anyway: answering faster would reveal which names exist
		user.PasswordHash = s.dummyHash
	}

	matches, err := s.check(ctx, user.PasswordHash, password)
	if err != nil {
		return "", User{}, err
	}

	if !known || !matches {
		return "", User{}, ErrInvalidCredentials
	}

	token := rand.Text()

	now := s.now()
	if err := s.repo.CreateSession(ctx, hashToken(token), user.ID, now, now.Add(SessionLifetime)); err != nil {
		return "", User{}, err
	}

	s.limiter.reset(client)

	return token, user, nil
}

func (s *Service) check(ctx context.Context, hash, password string) (bool, error) {
	select {
	case s.checks <- struct{}{}:
		defer func() { <-s.checks }()
		return checkPassword(hash, password)
	case <-ctx.Done():
		return false, ctx.Err()
	}
}

// Authenticate returns ErrUnauthorized when the token has no live session.
func (s *Service) Authenticate(ctx context.Context, token string) (User, error) {
	if token == "" {
		return User{}, ErrUnauthorized
	}

	return s.repo.FindSession(ctx, hashToken(token), s.now())
}

func (s *Service) Logout(ctx context.Context, token string) error {
	return s.repo.DeleteSession(ctx, hashToken(token))
}

func hashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}
