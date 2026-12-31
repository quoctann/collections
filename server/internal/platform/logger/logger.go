// Package logger writes JSON lines to stdout, tied to the trace of the request.
package logger

import (
	"context"
	"fmt"

	"go.opentelemetry.io/otel/trace"
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
)

type contextKey struct{}

func New(level string) (*zap.Logger, error) {
	parsed, err := zapcore.ParseLevel(level)
	if err != nil {
		return nil, fmt.Errorf("LOG_LEVEL: %w", err)
	}

	config := zap.NewProductionConfig()
	config.Level = zap.NewAtomicLevelAt(parsed)
	config.OutputPaths = []string{"stdout"}
	config.EncoderConfig.TimeKey = "time"
	config.EncoderConfig.EncodeTime = zapcore.RFC3339NanoTimeEncoder
	config.DisableStacktrace = true
	config.Sampling = nil

	return config.Build()
}

// Into returns a context that carries log, for From to find further down.
func Into(ctx context.Context, log *zap.Logger) context.Context {
	return context.WithValue(ctx, contextKey{}, log)
}

// From returns the logger to use while working on ctx. Every line it writes carries the trace_id
// and span_id of the current span, so it can be found from the trace in Tempo and back.
// Without a logger in ctx it uses the global one, which cmd/app sets at startup.
func From(ctx context.Context) *zap.Logger {
	log, found := ctx.Value(contextKey{}).(*zap.Logger)
	if !found {
		log = zap.L()
	}

	span := trace.SpanContextFromContext(ctx)
	if !span.IsValid() {
		return log
	}

	return log.With(
		zap.String("trace_id", span.TraceID().String()),
		zap.String("span_id", span.SpanID().String()),
	)
}
