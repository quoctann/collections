// Package mediatest provides in-memory media ports for fast tests.
package mediatest

import (
	"bytes"
	"context"
	"io"

	"github.com/quoctann/collections/server/internal/media/app"
)

type Repository struct {
	Media map[string]app.Media
	Err   error
}

func NewRepository() *Repository { return &Repository{Media: map[string]app.Media{}} }

func (r *Repository) Create(_ context.Context, m app.Media) error {
	if r.Err == nil {
		r.Media[m.ID] = m
	}

	return r.Err
}

func (r *Repository) Find(_ context.Context, id string) (app.Media, error) {
	m, ok := r.Media[id]
	if !ok {
		return app.Media{}, app.ErrNotFound
	}

	return m, nil
}

type Storage struct{ Files map[string][]byte }

func NewStorage() *Storage { return &Storage{Files: map[string][]byte{}} }

func (s *Storage) Put(_ context.Context, key, _ string, data []byte) error {
	s.Files[key] = data
	return nil
}

type file struct{ *bytes.Reader }

func (file) Close() error { return nil }

func (s *Storage) Open(_ context.Context, key string) (io.ReadSeekCloser, error) {
	data, ok := s.Files[key]
	if !ok {
		return nil, app.ErrNotFound
	}

	return file{bytes.NewReader(data)}, nil
}

func (s *Storage) Delete(_ context.Context, key string) error {
	delete(s.Files, key)
	return nil
}
