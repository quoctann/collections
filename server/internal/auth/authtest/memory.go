// Package authtest provides an in-memory auth repository for fast tests.
package authtest

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/quoctann/collections/server/internal/auth/app"
)

type session struct {
	userID    uuid.UUID
	expiresAt time.Time
}

type Memory struct {
	Users    map[string]app.User
	sessions map[string]session
}

func NewMemory() *Memory {
	return &Memory{
		Users:    map[string]app.User{},
		sessions: map[string]session{},
	}
}

func (m *Memory) FindUser(_ context.Context, username string) (app.User, error) {
	u, ok := m.Users[username]
	if !ok {
		return app.User{}, app.ErrUserNotFound
	}

	return u, nil
}

func (m *Memory) CreateUser(_ context.Context, u app.User) error {
	if _, ok := m.Users[u.Username]; ok {
		return app.ErrUserExists
	}

	m.Users[u.Username] = u

	return nil
}

func (m *Memory) SetPassword(_ context.Context, username, hash string) error {
	u, ok := m.Users[username]
	if !ok {
		return app.ErrUserNotFound
	}

	u.PasswordHash = hash

	m.Users[username] = u
	for k, s := range m.sessions {
		if s.userID == u.ID {
			delete(m.sessions, k)
		}
	}

	return nil
}

func (m *Memory) CreateSession(_ context.Context, tokenHash []byte, userID uuid.UUID, _, expiresAt time.Time) error {
	m.sessions[string(tokenHash)] = session{userID, expiresAt}
	return nil
}

func (m *Memory) FindSession(_ context.Context, tokenHash []byte, now time.Time) (app.User, error) {
	if s, ok := m.sessions[string(tokenHash)]; ok && s.expiresAt.After(now) {
		for _, u := range m.Users {
			if u.ID == s.userID {
				return u, nil
			}
		}
	}

	return app.User{}, app.ErrUnauthorized
}

func (m *Memory) DeleteSession(_ context.Context, tokenHash []byte) error {
	delete(m.sessions, string(tokenHash))
	return nil
}
