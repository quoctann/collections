// Package http takes uploads from the writer and serves files to readers.
package http

import (
	"errors"
	"io"
	"mime/multipart"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/quoctann/collections/server/internal/media/app"
	"github.com/quoctann/collections/server/internal/platform/api"
	"github.com/quoctann/collections/server/internal/platform/httpserver"
)

const (
	path = "/media/"
	// Room for the multipart headers around the file
	formOverhead = 64 << 10
)

type handler struct{ media *app.Service }

// Register serves files at /media/<id> on root and takes uploads on admin.
func Register(root, admin gin.IRouter, media *app.Service) {
	h := handler{media}
	root.GET(path+":id", h.serve)
	root.HEAD(path+":id", h.serve)
	admin.POST("/media", h.upload)
}

func (h handler) upload(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, app.MaxImageSize+formOverhead)

	form, err := c.Request.MultipartReader()
	if err != nil {
		httpserver.Fail(c, http.StatusBadRequest, api.InvalidRequest, "expected a form with a file")
		return
	}

	file, err := filePart(form)
	if err != nil {
		httpserver.Fail(c, http.StatusBadRequest, api.InvalidRequest, "the form has no file")
		return
	}

	m, err := h.media.UploadImage(c.Request.Context(), file)

	var tooLarge *http.MaxBytesError
	switch {
	case err == nil:
		c.JSON(
			http.StatusCreated,
			api.Media{
				Id:       m.ID,
				Url:      path + m.ID,
				MimeType: m.MimeType,
				Size:     int(m.Size),
				Width:    m.Width,
				Height:   m.Height,
			},
		)
	case errors.Is(err, app.ErrTooLarge), errors.As(err, &tooLarge):
		httpserver.Fail(c, http.StatusRequestEntityTooLarge, api.FileTooLarge, app.ErrTooLarge.Error())
	case errors.Is(err, app.ErrUnsupported):
		httpserver.Fail(c, http.StatusUnsupportedMediaType, api.UnsupportedMedia, err.Error())
	default:
		httpserver.Internal(c, err)
	}
}

func filePart(form *multipart.Reader) (io.Reader, error) {
	for {
		part, err := form.NextPart()
		if err != nil {
			return nil, err
		}

		if part.FormName() == "file" {
			return part, nil
		}
	}
}

func (h handler) serve(c *gin.Context) {
	m, file, err := h.media.Open(c.Request.Context(), c.Param("id"))
	if errors.Is(err, app.ErrNotFound) {
		httpserver.Fail(c, http.StatusNotFound, api.NotFound, app.ErrNotFound.Error())
		return
	}

	if err != nil {
		httpserver.Internal(c, err)
		return
	}

	defer func() { _ = file.Close() }()

	header := c.Writer.Header()
	header.Set("Content-Type", m.MimeType)
	// A stored file never changes, a new upload gets a new id
	header.Set("Cache-Control", "public, max-age=31536000, immutable")
	header.Set("ETag", `"`+m.ID+`"`)
	header.Set("Content-Security-Policy", "default-src 'none'; sandbox")
	http.ServeContent(c.Writer, c.Request, "", m.CreatedAt, file)
}
