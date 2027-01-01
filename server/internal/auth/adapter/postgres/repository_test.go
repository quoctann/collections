package postgres_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/quoctann/collections/server/internal/auth/adapter/postgres"
	"github.com/quoctann/collections/server/internal/auth/app"
	"github.com/quoctann/collections/server/internal/platform/postgres/postgrestest"
)

func TestRepository_KeepsUsersAndSessions(t *testing.T) {
	ctx := context.Background()
	now := time.Now()
	repo := postgres.NewRepository(postgrestest.New(t))
	s := app.NewService(repo, repo, func() time.Time { return now })

	const password = "một mật khẩu đủ dài"

	if err := s.CreateUser(ctx, "tan", password); err != nil {
		t.Fatal(err)
	}

	if err := s.CreateUser(ctx, "tan", password); !errors.Is(err, app.ErrUserExists) {
		t.Errorf("duplicate: %v", err)
	}

	if _, _, err := s.Login(ctx, "ai-do", password, "ip"); !errors.Is(err, app.ErrInvalidCredentials) {
		t.Errorf("unknown user: %v", err)
	}

	login := func() string {
		token, _, err := s.Login(ctx, "tan", password, "ip")
		if err != nil {
			t.Fatal(err)
		}

		return token
	}

	first, second := login(), login()
	if u, err := s.Authenticate(ctx, first); err != nil || u.Username != "tan" {
		t.Errorf("authenticate: %+v %v", u, err)
	}

	if err := s.Logout(ctx, first); err != nil {
		t.Fatal(err)
	}

	if _, err := s.Authenticate(ctx, first); !errors.Is(err, app.ErrUnauthorized) {
		t.Errorf("after logout: %v", err)
	}

	if err := s.SetPassword(ctx, "tan", password+"!"); err != nil {
		t.Fatal(err)
	}

	if _, err := s.Authenticate(ctx, second); !errors.Is(err, app.ErrUnauthorized) {
		t.Errorf("after new password: %v", err)
	}

	if err := s.SetPassword(ctx, "ai-do", password); !errors.Is(err, app.ErrUserNotFound) {
		t.Errorf("unknown user: %v", err)
	}
}
