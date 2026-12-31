// Package s3 keeps media files in any storage that speaks the S3 API, such as RustFS or R2.
// It only uses basic operations, so moving between them is a change of configuration.
package s3

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/url"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"

	"github.com/quoctann/collections/server/internal/media/app"
)

type Config struct {
	Endpoint  string
	Region    string
	Bucket    string
	AccessKey string
	SecretKey string
}

type Storage struct {
	client *minio.Client
	bucket string
	region string
}

var _ app.Storage = (*Storage)(nil)

func New(c Config) (*Storage, error) {
	endpoint, err := url.Parse(c.Endpoint)
	if err != nil || endpoint.Host == "" {
		return nil, fmt.Errorf("S3 endpoint must be a full address such as http://localhost:9000")
	}

	secure := endpoint.Scheme == "https"

	transport, err := minio.DefaultTransport(secure)
	if err != nil {
		return nil, fmt.Errorf("set up S3 connection: %w", err)
	}

	client, err := minio.New(endpoint.Host, &minio.Options{
		Creds:  credentials.NewStaticV4(c.AccessKey, c.SecretKey, ""),
		Secure: secure,
		// Each call becomes a span in the trace of the request
		Transport:    otelhttp.NewTransport(transport),
		Region:       c.Region,
		BucketLookup: minio.BucketLookupPath,
	})
	if err != nil {
		return nil, fmt.Errorf("set up S3 client: %w", err)
	}

	return &Storage{
		client: client,
		bucket: c.Bucket,
		region: c.Region,
	}, nil
}

// EnsureBucket creates the bucket when it is missing. Meant for local development.
func (s *Storage) EnsureBucket(ctx context.Context) error {
	exists, err := s.client.BucketExists(ctx, s.bucket)
	if err != nil {
		return fmt.Errorf("look up bucket: %w", err)
	}

	if exists {
		return nil
	}

	if err := s.client.MakeBucket(ctx, s.bucket, minio.MakeBucketOptions{Region: s.region}); err != nil {
		return fmt.Errorf("create bucket: %w", err)
	}

	return nil
}

func (s *Storage) Put(ctx context.Context, key, mimeType string, data []byte) error {
	_, err := s.client.PutObject(
		ctx,
		s.bucket,
		key,
		bytes.NewReader(data),
		int64(len(data)),
		minio.PutObjectOptions{ContentType: mimeType},
	)

	return err
}

// Open checks that the file exists: the client library would otherwise only fail on the first read.
func (s *Storage) Open(ctx context.Context, key string) (io.ReadSeekCloser, error) {
	object, err := s.client.GetObject(ctx, s.bucket, key, minio.GetObjectOptions{})
	if err != nil {
		return nil, err
	}

	if _, err := object.Stat(); err != nil {
		_ = object.Close()

		if minio.ToErrorResponse(err).Code == "NoSuchKey" {
			return nil, app.ErrNotFound
		}

		return nil, err
	}

	return object, nil
}

func (s *Storage) Delete(ctx context.Context, key string) error {
	return s.client.RemoveObject(ctx, s.bucket, key, minio.RemoveObjectOptions{})
}
