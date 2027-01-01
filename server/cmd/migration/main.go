// Command migration writes migration files with Atlas. It is a tool for development, run from server/
// by `make migration` and `make migration-hash`, and is not part of the website.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"regexp"
	"syscall"
	"time"

	"github.com/quoctann/collections/server/internal/platform/config"
	"github.com/quoctann/collections/server/internal/platform/postgres/tempdb"
)

const (
	// The Community build is Apache 2.0; the default one is not
	atlasImage  = "arigaio/atlas:1.4.9-community"
	dropTimeout = 10 * time.Second
)

var namePattern = regexp.MustCompile(`^[a-z0-9_]+$`)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	err := run(ctx, os.Args[1:])

	stop()

	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(ctx context.Context, args []string) error {
	switch {
	case len(args) == 2 && args[0] == "diff" && namePattern.MatchString(args[1]):
		return diff(ctx, args[1])
	case len(args) == 1 && args[0] == "hash":
		return atlas(ctx, "", "migrate", "hash", "--env", "local")
	}

	return errors.New("cách dùng: migration diff <tên gồm a-z, 0-9, _> | migration hash")
}

// diff compares schema.sql with the migrations. Atlas replays them in an empty database, made for
// this run only.
func diff(ctx context.Context, name string) (err error) {
	c, err := config.Load[config.Database]()
	if err != nil {
		return err
	}

	temp, drop, err := tempdb.New(ctx, c, "collections_atlas")
	if err != nil {
		return err
	}

	defer func() {
		// Ctrl+C ends ctx, the clean-up still has to run
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), dropTimeout)
		defer cancel()

		err = errors.Join(err, drop(ctx))
	}()

	return atlas(ctx, temp.URL()+"&search_path=public", "migrate", "diff", name, "--env", "local")
}

// atlas runs the tool in a container on the network of this machine. The address holds a password, so
// it goes through the environment and not through the arguments, which other processes can see.
func atlas(ctx context.Context, devURL string, args ...string) error {
	dir, err := os.Getwd()
	if err != nil {
		return err
	}

	docker := []string{
		"run", "--rm",
		"--network", "host",
		"--user", fmt.Sprintf("%d:%d", os.Getuid(), os.Getgid()),
		"--env", "HOME=/tmp",
		"--env", "ATLAS_DEV_URL",
		"--volume", dir + ":/server",
		"--workdir", "/server",
		atlasImage,
	}

	command := exec.CommandContext(ctx, "docker", append(docker, args...)...) //nolint:gosec // the name is checked
	command.Env = append(os.Environ(), "ATLAS_DEV_URL="+devURL)
	command.Stdout, command.Stderr = os.Stdout, os.Stderr

	if err := command.Run(); err != nil {
		return fmt.Errorf("atlas: %w", err)
	}

	return nil
}
