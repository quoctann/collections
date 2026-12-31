package postgres_test

import (
	"context"
	"testing"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/codes"
	"go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/sdk/trace/tracetest"

	"github.com/quoctann/collections/server/internal/platform/postgres/postgrestest"
)

func TestQueries_AppearInsideTheTraceOfTheRequest(t *testing.T) {
	pool := postgrestest.New(t)

	// Only now: starting the container makes spans too
	spans := tracetest.NewSpanRecorder()
	otel.SetTracerProvider(trace.NewTracerProvider(trace.WithSpanProcessor(spans)))

	// Outside a request, such as the readiness probe: no trace of its own
	if err := pool.Ping(context.Background()); err != nil {
		t.Fatal(err)
	}

	if n := len(spans.Ended()); n != 0 {
		t.Fatalf("%d spans outside a request", n)
	}

	ctx, request := otel.Tracer("test").Start(context.Background(), "request")

	if _, err := pool.Exec(ctx, "-- name: CountUsers :one\nSELECT count(*) FROM users"); err != nil {
		t.Fatal(err)
	}

	if _, err := pool.Exec(ctx, "SELECT * FROM missing"); err == nil {
		t.Fatal("expected an error")
	}

	ended := spans.Ended()
	if len(ended) != 2 {
		t.Fatalf("got %d spans, want 2", len(ended))
	}

	if ended[0].Name() != "postgres CountUsers" || ended[0].Parent().SpanID() != request.SpanContext().SpanID() {
		t.Errorf("query span = %q under %v", ended[0].Name(), ended[0].Parent().SpanID())
	}

	if ended[1].Name() != "postgres SELECT" || ended[1].Status().Code != codes.Error {
		t.Errorf("failed query span = %q, %v", ended[1].Name(), ended[1].Status())
	}
}
