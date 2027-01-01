package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"golang.org/x/term"

	authpg "github.com/quoctann/collections/server/internal/auth/adapter/postgres"
	authapp "github.com/quoctann/collections/server/internal/auth/app"
	"github.com/quoctann/collections/server/internal/platform/config"
	"github.com/quoctann/collections/server/internal/platform/postgres"
)

func userCommand() *cobra.Command {
	command := &cobra.Command{
		Use:   "user",
		Short: "Quản lý tài khoản đăng nhập",
	}

	command.AddCommand(
		credentialsCommand("create", "Tạo tài khoản", "Đã tạo tài khoản", (*authapp.Service).CreateUser),
		credentialsCommand(
			"password",
			"Đặt lại mật khẩu và đăng xuất mọi nơi",
			"Đã đổi mật khẩu",
			(*authapp.Service).SetPassword,
		),
	)

	return command
}

func credentialsCommand(
	use, short, done string,
	action func(*authapp.Service, context.Context, string, string) error,
) *cobra.Command {
	return &cobra.Command{
		Use:   use,
		Short: short,
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			c, err := config.Load[config.Database]()
			if err != nil {
				return err
			}

			username, password, err := readCredentials(cmd)
			if err != nil {
				return err
			}

			pool, err := postgres.Open(cmd.Context(), c)
			if err != nil {
				return err
			}
			defer pool.Close()

			repo := authpg.NewRepository(pool)
			auth := authapp.NewService(repo, repo, time.Now)

			if err := action(auth, cmd.Context(), username, password); err != nil {
				return explain(err)
			}

			cmd.Println(done, username)

			return nil
		},
	}
}

// readCredentials asks on the terminal without showing the password. When stdin is not a terminal
// it reads the name and the password from two lines, for scripts. Neither is ever an argument,
// which would end up in the shell history.
func readCredentials(cmd *cobra.Command) (username, password string, err error) {
	input := bufio.NewReader(cmd.InOrStdin())
	fd := int(os.Stdin.Fd())
	interactive := term.IsTerminal(fd)
	line := func() (string, error) {
		s, err := input.ReadString('\n')
		if err != nil && s == "" {
			return "", fmt.Errorf("đọc dữ liệu nhập: %w", err)
		}

		return strings.TrimRight(s, "\r\n"), nil
	}

	if interactive {
		cmd.Print("Tên đăng nhập: ")
	}

	if username, err = line(); err != nil {
		return "", "", err
	}

	if !interactive {
		password, err = line()
		return username, password, err
	}

	ask := func(prompt string) (string, error) {
		cmd.Print(prompt)

		secret, err := term.ReadPassword(fd)

		cmd.Println()

		return string(secret), err
	}

	if password, err = ask("Mật khẩu (ít nhất 12 ký tự): "); err != nil {
		return "", "", err
	}

	again, err := ask("Nhập lại mật khẩu: ")
	if err == nil && again != password {
		err = errors.New("hai lần nhập không giống nhau")
	}

	return username, password, err
}

func explain(err error) error {
	switch {
	case errors.Is(err, authapp.ErrUserExists):
		return errors.New("tên này đã có, dùng `user password` để đặt lại mật khẩu")
	case errors.Is(err, authapp.ErrUserNotFound):
		return errors.New("không có tài khoản này")
	case errors.Is(err, authapp.ErrWeakPassword):
		return errors.New("mật khẩu cần ít nhất 12 ký tự")
	case errors.Is(err, authapp.ErrInvalidUsername):
		return errors.New("tên đăng nhập không được trống")
	}

	return err
}
