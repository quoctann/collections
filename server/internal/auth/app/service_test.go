package app_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/quoctann/collections/server/internal/auth/app"
	"github.com/quoctann/collections/server/internal/auth/apptest"
)

const password = "một mật khẩu đủ dài"

var ctx = context.Background()

type clock struct{ t time.Time }

func setup(t *testing.T) (*app.Service, *apptest.Memory, *clock) {
	t.Helper()

	repo, c := apptest.NewMemory(), &clock{time.Date(2026, 12, 29, 0, 0, 0, 0, time.UTC)}

	s := app.NewService(repo, repo, func() time.Time { return c.t })
	if err := s.CreateUser(ctx, "tan", password); err != nil {
		t.Fatal(err)
	}

	return s, repo, c
}

func login(t *testing.T, s *app.Service) string {
	t.Helper()

	token, user, err := s.Login(ctx, "tan", password, "1.1.1.1")
	if err != nil || token == "" || user.Username != "tan" {
		t.Fatalf("login: %q %+v %v", token, user, err)
	}

	return token
}

func TestCreateUser_StoresAnArgon2idHash(t *testing.T) {
	s, repo, _ := setup(t)
	if h := repo.Users["tan"].PasswordHash; !strings.HasPrefix(h, "$argon2id$") || strings.Contains(h, password) {
		t.Errorf("hash = %q", h)
	}

	if err := s.CreateUser(ctx, "tan", password); !errors.Is(err, app.ErrUserExists) {
		t.Errorf("duplicate: %v", err)
	}

	if err := s.CreateUser(ctx, "b", "ngắn"); !errors.Is(err, app.ErrWeakPassword) {
		t.Errorf("weak: %v", err)
	}

	if err := s.CreateUser(ctx, " ", password); !errors.Is(err, app.ErrInvalidUsername) {
		t.Errorf("blank: %v", err)
	}
}

func TestLogin_OpensASessionUntilLogout(t *testing.T) {
	s, _, _ := setup(t)

	token := login(t, s)
	if u, err := s.Authenticate(ctx, token); err != nil || u.Username != "tan" {
		t.Fatalf("authenticate: %+v %v", u, err)
	}

	if err := s.Logout(ctx, token); err != nil {
		t.Fatal(err)
	}

	if _, err := s.Authenticate(ctx, token); !errors.Is(err, app.ErrUnauthorized) {
		t.Errorf("after logout: %v", err)
	}
}

func TestLogin_SameErrorForWrongNameAndWrongPassword(t *testing.T) {
	s, _, _ := setup(t)
	for _, c := range [][2]string{{"tan", "sai"}, {"ai-do", password}} {
		if _, _, err := s.Login(ctx, c[0], c[1], "1.1.1.1"); !errors.Is(err, app.ErrInvalidCredentials) {
			t.Errorf("%s: %v", c[0], err)
		}
	}
}

func TestLogin_LimitsFailuresPerClient(t *testing.T) {
	s, _, c := setup(t)
	for range app.MaxFailures {
		if _, _, err := s.Login(ctx, "tan", "sai", "6.6.6.6"); !errors.Is(err, app.ErrInvalidCredentials) {
			t.Fatal(err)
		}
	}

	if _, _, err := s.Login(ctx, "tan", password, "6.6.6.6"); !errors.Is(err, app.ErrTooManyAttempts) {
		t.Errorf("blocked client: %v", err)
	}

	login(t, s) // another client is not affected

	c.t = c.t.Add(app.FailureWindow + time.Second)
	if _, _, err := s.Login(ctx, "tan", password, "6.6.6.6"); err != nil {
		t.Errorf("after the window: %v", err)
	}
}

func TestAuthenticate_RejectsExpiredAndUnknownTokens(t *testing.T) {
	s, _, c := setup(t)
	token := login(t, s)
	c.t = c.t.Add(app.SessionLifetime)

	for _, bad := range []string{token, "", "không có"} {
		if _, err := s.Authenticate(ctx, bad); !errors.Is(err, app.ErrUnauthorized) {
			t.Errorf("%q: %v", bad, err)
		}
	}
}

func TestSetPassword_EndsEverySession(t *testing.T) {
	s, _, _ := setup(t)

	token := login(t, s)
	if err := s.SetPassword(ctx, "tan", "một mật khẩu khác hẳn"); err != nil {
		t.Fatal(err)
	}

	if _, err := s.Authenticate(ctx, token); !errors.Is(err, app.ErrUnauthorized) {
		t.Errorf("old session: %v", err)
	}

	if _, _, err := s.Login(ctx, "tan", password, "1.1.1.1"); !errors.Is(err, app.ErrInvalidCredentials) {
		t.Errorf("old password: %v", err)
	}
}
