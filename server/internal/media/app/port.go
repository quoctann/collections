package app

import (
	"context"
	"errors"
	"io"
)

// ErrNotFound is what both ports return for media or a file that is not there.
var ErrNotFound = errors.New("media not found")

// Repository keeps the records of the files.
type Repository interface {
	Create(ctx context.Context, m Media) error
	Find(ctx context.Context, id string) (Media, error)
}

// Storage keeps the files. Open allows seeking, so parts of a file can be served.
type Storage interface {
	Put(ctx context.Context, key, mimeType string, data []byte) error
	Open(ctx context.Context, key string) (io.ReadSeekCloser, error)
	Delete(ctx context.Context, key string) error
}
