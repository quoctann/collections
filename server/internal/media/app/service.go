// Package app holds the media use cases and the ports they need.
package app

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"image"
	"io"
	"time"

	// Formats that image.DecodeConfig recognises
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"

	// WebP is not in the standard library
	_ "golang.org/x/image/webp"
)

var (
	ErrNotFound    = errors.New("media not found")
	ErrTooLarge    = errors.New("file is too large")
	ErrUnsupported = errors.New("file type is not supported")
)

const (
	MaxImageSize   = 10 << 20
	cleanupTimeout = 10 * time.Second
)

type Media struct {
	ID         string
	StorageKey string
	MimeType   string
	Size       int64
	Width      int
	Height     int
	CreatedAt  time.Time
}

// Repository returns ErrNotFound for unknown media.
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

type Service struct {
	repo    Repository
	storage Storage
}

func NewService(repo Repository, storage Storage) *Service {
	return &Service{repo, storage}
}

// UploadImage decides the type from the content, never from what the client claims.
func (s *Service) UploadImage(ctx context.Context, file io.Reader) (Media, error) {
	data, err := io.ReadAll(io.LimitReader(file, MaxImageSize+1))
	if err != nil {
		return Media{}, fmt.Errorf("read upload: %w", err)
	}

	if len(data) > MaxImageSize {
		return Media{}, ErrTooLarge
	}

	config, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || config.Width < 1 || config.Height < 1 {
		return Media{}, ErrUnsupported
	}

	id := make([]byte, 16)
	_, _ = rand.Read(id) // never fails: crypto/rand stops the program instead
	m := Media{
		ID:       hex.EncodeToString(id),
		MimeType: "image/" + format,
		Size:     int64(len(data)),
		Width:    config.Width,
		Height:   config.Height,
	}

	m.StorageKey = "images/" + m.ID + "." + format

	// File first: a record never points to a file that is not there
	if err := s.storage.Put(ctx, m.StorageKey, m.MimeType, data); err != nil {
		return Media{}, fmt.Errorf("store image: %w", err)
	}

	if err := s.repo.Create(ctx, m); err != nil {
		// The request may already be cancelled, the clean-up still has to run
		cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), cleanupTimeout)
		defer cancel()

		return Media{}, errors.Join(fmt.Errorf("record image: %w", err), s.storage.Delete(cleanup, m.StorageKey))
	}

	return m, nil
}

// Open returns the stored file. The caller closes it.
func (s *Service) Open(ctx context.Context, id string) (Media, io.ReadSeekCloser, error) {
	m, err := s.repo.Find(ctx, id)
	if err != nil {
		return Media{}, nil, err
	}

	file, err := s.storage.Open(ctx, m.StorageKey)
	if err != nil {
		return Media{}, nil, fmt.Errorf("open %s: %w", m.StorageKey, err)
	}

	return m, file, nil
}
