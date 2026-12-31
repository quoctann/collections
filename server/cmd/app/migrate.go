package main

import (
	"github.com/spf13/cobra"

	"github.com/quoctann/collections/server/internal/platform/config"
	"github.com/quoctann/collections/server/internal/platform/postgres"
)

func migrateCommand() *cobra.Command {
	up := &cobra.Command{
		Use:   "up",
		Short: "Chạy các migration còn thiếu",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			c, err := config.Load[config.Database]()
			if err != nil {
				return err
			}

			pool, err := postgres.Open(cmd.Context(), c.URL)
			if err != nil {
				return err
			}
			defer pool.Close()

			names, err := postgres.Migrate(cmd.Context(), pool)
			if err != nil {
				return err
			}

			for _, name := range names {
				cmd.Println("Đã chạy", name)
			}

			if len(names) == 0 {
				cmd.Println("Không có migration mới")
			}

			return nil
		},
	}

	command := &cobra.Command{
		Use:   "migrate",
		Short: "Quản lý schema của database",
	}

	command.AddCommand(up)

	return command
}
