package s3_test

import (
	"context"
	"errors"
	"io"
	"testing"

	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/wait"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/sdk/trace/tracetest"

	"github.com/quoctann/collections/server/internal/media/adapter/s3"
	"github.com/quoctann/collections/server/internal/media/app"
)

func TestStorage_WithRustFS(t *testing.T) {
	if testing.Short() {
		t.Skip("needs a RustFS container")
	}

	ctx := context.Background()
	c, err := testcontainers.Run(
		ctx,
		"rustfs/rustfs:1.1.0",
		testcontainers.WithEnv(
			map[string]string{"RUSTFS_ACCESS_KEY": "test-access", "RUSTFS_SECRET_KEY": "test-secret"},
		),
		testcontainers.WithExposedPorts("9000/tcp"),
		testcontainers.WithWaitStrategy(wait.ForHTTP("/health").WithPort("9000/tcp")),
	)
	testcontainers.CleanupContainer(t, c)

	if err != nil {
		t.Fatal(err)
	}

	endpoint, err := c.PortEndpoint(ctx, "9000/tcp", "http")
	if err != nil {
		t.Fatal(err)
	}

	spans := tracetest.NewSpanRecorder()
	otel.SetTracerProvider(trace.NewTracerProvider(trace.WithSpanProcessor(spans)))

	storage, err := s3.New(s3.Config{
		Endpoint:  endpoint,
		Region:    "us-east-1",
		Bucket:    "media",
		AccessKey: "test-access",
		SecretKey: "test-secret",
	})
	if err != nil {
		t.Fatal(err)
	}

	for range 2 { // the second call finds the bucket already there
		if err := storage.EnsureBucket(ctx); err != nil {
			t.Fatal(err)
		}
	}

	ctx, request := otel.Tracer("test").Start(ctx, "request")
	if err := storage.Put(ctx, "images/a.png", "image/png", []byte("0123456789")); err != nil {
		t.Fatal(err)
	}

	calls := spans.Ended()
	if last := calls[len(calls)-1]; last.Parent().SpanID() != request.SpanContext().SpanID() {
		t.Errorf("%s is not in the trace of the request", last.Name())
	}

	f, err := storage.Open(ctx, "images/a.png")
	if err != nil {
		t.Fatal(err)
	}

	if _, err := f.Seek(4, io.SeekStart); err != nil {
		t.Fatal(err)
	}

	if got, err := io.ReadAll(f); err != nil || string(got) != "456789" {
		t.Errorf("part of the file: %q, %v", got, err)
	}

	_ = f.Close()

	if err := storage.Delete(ctx, "images/a.png"); err != nil {
		t.Fatal(err)
	}

	if _, err := storage.Open(ctx, "images/a.png"); !errors.Is(err, app.ErrNotFound) {
		t.Errorf("after delete: %v", err)
	}
}
