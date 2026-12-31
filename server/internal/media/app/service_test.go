package app_test

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/png"
	"io"
	"strings"
	"testing"

	"github.com/quoctann/collections/server/internal/media/app"
	"github.com/quoctann/collections/server/internal/media/mediatest"
)

var ctx = context.Background()

func pngFile(t *testing.T, w, h int) []byte {
	t.Helper()

	var b bytes.Buffer
	if err := png.Encode(&b, image.NewGray(image.Rect(0, 0, w, h))); err != nil {
		t.Fatal(err)
	}

	return b.Bytes()
}

func TestUploadImage_StoresTheFileAndItsSize(t *testing.T) {
	repo, storage := mediatest.NewRepository(), mediatest.NewStorage()
	s := app.NewService(repo, storage)
	data := pngFile(t, 30, 20)

	m, err := s.UploadImage(ctx, bytes.NewReader(data))
	if err != nil || len(m.ID) < 20 || m.MimeType != "image/png" || m.Width != 30 || m.Height != 20 ||
		m.Size != int64(len(data)) {
		t.Fatalf("got %+v, %v", m, err)
	}

	_, f, err := s.Open(ctx, m.ID)
	if err != nil {
		t.Fatal(err)
	}

	if got, _ := io.ReadAll(f); !bytes.Equal(got, data) {
		t.Error("stored file differs")
	}
}

func TestUploadImage_DecidesByContent(t *testing.T) {
	s := app.NewService(mediatest.NewRepository(), mediatest.NewStorage())
	for name, data := range map[string]string{
		"svg":        `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
		"html":       "<!doctype html><script>alert(1)</script>",
		"broken png": "\x89PNG\r\n\x1a\n nothing else",
		"empty":      "",
	} {
		if _, err := s.UploadImage(ctx, strings.NewReader(data)); !errors.Is(err, app.ErrUnsupported) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

func TestUploadImage_RejectsLargeFiles(t *testing.T) {
	s := app.NewService(mediatest.NewRepository(), mediatest.NewStorage())
	if _, err := s.UploadImage(
		ctx,
		bytes.NewReader(make([]byte, app.MaxImageSize+1)),
	); !errors.Is(err, app.ErrTooLarge) {
		t.Errorf("got %v", err)
	}
}

func TestUploadImage_LeavesNoFileWhenTheRecordFails(t *testing.T) {
	repo, storage := mediatest.NewRepository(), mediatest.NewStorage()

	repo.Err = errors.New("db down")
	if _, err := app.NewService(repo, storage).UploadImage(ctx, bytes.NewReader(pngFile(t, 1, 1))); err == nil {
		t.Fatal("want an error")
	}

	if len(storage.Files) != 0 {
		t.Error("orphan file left behind")
	}
}

func TestOpen_UnknownMedia(t *testing.T) {
	s := app.NewService(mediatest.NewRepository(), mediatest.NewStorage())
	if _, _, err := s.Open(ctx, "nope"); !errors.Is(err, app.ErrNotFound) {
		t.Errorf("got %v", err)
	}
}
