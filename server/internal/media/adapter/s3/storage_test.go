package s3_test

import (
	"context"
	"crypto/rand"
	"errors"
	"io"
	"net/url"
	"strings"
	"testing"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/sdk/trace/tracetest"

	"github.com/quoctann/collections/server/internal/media/adapter/s3"
	"github.com/quoctann/collections/server/internal/media/app"
	"github.com/quoctann/collections/server/internal/platform/config"
	"github.com/quoctann/collections/server/internal/platform/config/configtest"
)

const key = "images/a.png"

// newBucket returns the settings of a bucket that does not exist yet, and removes it after the test.
func newBucket(t *testing.T) s3.Config {
	t.Helper()

	c := configtest.Load[config.S3](t)
	bucket := "collections-test-" + strings.ToLower(rand.Text())

	endpoint, err := url.Parse(c.Endpoint)
	if err != nil {
		t.Fatal(err)
	}

	client, err := minio.New(endpoint.Host, &minio.Options{
		Creds:        credentials.NewStaticV4(c.AccessKey, c.SecretKey, ""),
		Secure:       endpoint.Scheme == "https",
		Region:       c.Region,
		BucketLookup: minio.BucketLookupPath,
	})
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		ctx := context.Background()

		if exists, err := client.BucketExists(ctx, bucket); err == nil && !exists {
			return
		}

		// Only when the test stopped halfway: a bucket must be empty before it can go
		if err := client.RemoveObject(ctx, bucket, key, minio.RemoveObjectOptions{}); err != nil {
			t.Error(err)
		}

		if err := client.RemoveBucket(ctx, bucket); err != nil {
			t.Error(err)
		}
	})

	return s3.Config{
		Endpoint:  c.Endpoint,
		Region:    c.Region,
		Bucket:    bucket,
		AccessKey: c.AccessKey,
		SecretKey: c.SecretKey,
	}
}

func TestStorage_WithRealServer(t *testing.T) {
	if testing.Short() {
		t.Skip("needs S3")
	}

	ctx := context.Background()
	settings := newBucket(t)

	spans := tracetest.NewSpanRecorder()
	otel.SetTracerProvider(trace.NewTracerProvider(trace.WithSpanProcessor(spans)))

	storage, err := s3.New(settings)
	if err != nil {
		t.Fatal(err)
	}

	for range 2 { // the second call finds the bucket already there
		if err := storage.EnsureBucket(ctx); err != nil {
			t.Fatal(err)
		}
	}

	ctx, request := otel.Tracer("test").Start(ctx, "request")
	if err := storage.Put(ctx, key, "image/png", []byte("0123456789")); err != nil {
		t.Fatal(err)
	}

	calls := spans.Ended()
	if last := calls[len(calls)-1]; last.Parent().SpanID() != request.SpanContext().SpanID() {
		t.Errorf("%s is not in the trace of the request", last.Name())
	}

	f, err := storage.Open(ctx, key)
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

	if err := storage.Delete(ctx, key); err != nil {
		t.Fatal(err)
	}

	if _, err := storage.Open(ctx, key); !errors.Is(err, app.ErrNotFound) {
		t.Errorf("after delete: %v", err)
	}
}
