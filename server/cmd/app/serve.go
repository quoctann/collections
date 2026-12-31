package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/spf13/cobra"
	"go.opentelemetry.io/otel"
	"go.uber.org/zap"

	articlepg "github.com/quoctann/collections/server/internal/article/adapter/postgres"
	articleapp "github.com/quoctann/collections/server/internal/article/app"
	authpg "github.com/quoctann/collections/server/internal/auth/adapter/postgres"
	authapp "github.com/quoctann/collections/server/internal/auth/app"
	mediapg "github.com/quoctann/collections/server/internal/media/adapter/postgres"
	"github.com/quoctann/collections/server/internal/media/adapter/s3"
	mediaapp "github.com/quoctann/collections/server/internal/media/app"
	"github.com/quoctann/collections/server/internal/platform/config"
	"github.com/quoctann/collections/server/internal/platform/logger"
	"github.com/quoctann/collections/server/internal/platform/postgres"
	"github.com/quoctann/collections/server/internal/platform/tracing"
	"github.com/quoctann/collections/server/internal/webui"
)

const (
	readyTimeout    = 2 * time.Second
	shutdownTimeout = 20 * time.Second
	flushTimeout    = 5 * time.Second
)

func serveCommand() *cobra.Command {
	return &cobra.Command{
		Use:   "serve",
		Short: "Chạy website",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			c, err := config.Load[config.Server]()
			if err != nil {
				return err
			}

			return serve(cmd.Context(), c)
		},
	}
}

func serve(ctx context.Context, c config.Server) error {
	publicURL, err := config.Origin(c.PublicURL)
	if err != nil {
		return err
	}

	log, err := logger.New(c.LogLevel)
	if err != nil {
		return err
	}

	defer func() { _ = log.Sync() }()
	// For lines written outside a request, where the context carries no logger
	defer zap.ReplaceGlobals(log)()

	otel.SetErrorHandler(otel.ErrorHandlerFunc(func(err error) { log.Warn("tracing", zap.Error(err)) }))

	flushTraces, err := tracing.Setup(ctx, serviceName, c.OTLPEndpoint)
	if err != nil {
		return err
	}

	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), flushTimeout)
		defer cancel()

		if err := flushTraces(ctx); err != nil {
			log.Warn("flush traces", zap.Error(err))
		}
	}()

	pool, err := postgres.Open(ctx, c.URL)
	if err != nil {
		return err
	}
	defer pool.Close()

	storage, err := s3.New(s3.Config{
		Endpoint:  c.Endpoint,
		Region:    c.Region,
		Bucket:    c.Bucket,
		AccessKey: c.AccessKey,
		SecretKey: c.SecretKey,
	})
	if err != nil {
		return err
	}

	if c.CreateBucket {
		if err := storage.EnsureBucket(ctx); err != nil {
			return err
		}
	}

	router, err := newRouter(publicURL, c.TrustedProxies, log, services{
		articles: articleapp.NewService(articlepg.NewRepository(pool)),
		auth:     authapp.NewService(authpg.NewRepository(pool), time.Now),
		media:    mediaapp.NewService(mediapg.NewRepository(pool), storage),
		ready: func(ctx context.Context) error {
			ctx, cancel := context.WithTimeout(ctx, readyTimeout)
			defer cancel()

			return pool.Ping(ctx)
		},
		dist: webui.Dist(),
	})
	if err != nil {
		return err
	}

	server := &http.Server{
		Addr:              c.Addr,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       2 * time.Minute,
		WriteTimeout:      2 * time.Minute,
		IdleTimeout:       2 * time.Minute,
	}

	return run(ctx, server, log)
}

// run serves until ctx ends, then lets the requests in progress finish.
func run(ctx context.Context, server *http.Server, log *zap.Logger) error {
	failed := make(chan error, 1)
	go func() { failed <- server.ListenAndServe() }()

	log.Info("listening", zap.String("addr", server.Addr))

	select {
	case err := <-failed:
		return fmt.Errorf("serve: %w", err)
	case <-ctx.Done():
	}

	log.Info("shutting down")

	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()

	if err := server.Shutdown(ctx); err != nil {
		return fmt.Errorf("shut down: %w", err)
	}

	if err := <-failed; !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("serve: %w", err)
	}

	return nil
}
