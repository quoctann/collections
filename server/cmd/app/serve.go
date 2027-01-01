package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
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

	stores, err := openStores(ctx, c)
	if err != nil {
		return err
	}
	defer stores.pool.Close()

	router, err := newRouter(publicURL, c.TrustedProxies, log, newServices(stores))
	if err != nil {
		return err
	}

	return run(ctx, newServer(c.Addr, router), log)
}

// stores is everything outside this process that keeps data.
type stores struct {
	pool  *pgxpool.Pool
	files *s3.Storage
}

// openStores leaves nothing open when it fails. The caller closes the pool.
func openStores(ctx context.Context, c config.Server) (stores, error) {
	files, err := s3.New(s3.Config{
		Endpoint:  c.S3.Endpoint,
		Region:    c.S3.Region,
		Bucket:    c.S3.Bucket,
		AccessKey: c.S3.AccessKey,
		SecretKey: c.S3.SecretKey,
	})
	if err != nil {
		return stores{}, err
	}

	if c.S3.CreateBucket {
		if err := files.EnsureBucket(ctx); err != nil {
			return stores{}, err
		}
	}

	pool, err := postgres.Open(ctx, c.Database)
	if err != nil {
		return stores{}, err
	}

	return stores{
		pool:  pool,
		files: files,
	}, nil
}

// newServices joins each feature to its stores.
func newServices(s stores) services {
	accounts := authpg.NewRepository(s.pool)

	return services{
		articles: articleapp.NewService(articlepg.NewRepository(s.pool)),
		auth:     authapp.NewService(accounts, accounts, time.Now),
		media:    mediaapp.NewService(mediapg.NewRepository(s.pool), s.files),
		ready: func(ctx context.Context) error {
			ctx, cancel := context.WithTimeout(ctx, readyTimeout)
			defer cancel()

			return s.pool.Ping(ctx)
		},
		dist: webui.Dist(),
	}
}

func newServer(addr string, handler http.Handler) *http.Server {
	return &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       2 * time.Minute,
		WriteTimeout:      2 * time.Minute,
		IdleTimeout:       2 * time.Minute,
	}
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
