// Command collections runs the website: one binary with the API, the web app and its own tools.
package main

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/spf13/cobra"
)

const serviceName = "collections"

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	root := &cobra.Command{
		Use:          serviceName,
		Short:        "Website cá nhân Collections",
		SilenceUsage: true,
	}

	root.AddCommand(serveCommand(), migrateCommand(), userCommand())

	if err := root.ExecuteContext(ctx); err != nil {
		stop()
		os.Exit(1)
	}
}
