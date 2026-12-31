package main

import (
	"context"
	"errors"
	"io/fs"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"go.uber.org/zap"

	articlehttp "github.com/quoctann/collections/server/internal/article/adapter/http"
	articleapp "github.com/quoctann/collections/server/internal/article/app"
	"github.com/quoctann/collections/server/internal/article/domain"
	authhttp "github.com/quoctann/collections/server/internal/auth/adapter/http"
	authapp "github.com/quoctann/collections/server/internal/auth/app"
	mediahttp "github.com/quoctann/collections/server/internal/media/adapter/http"
	mediaapp "github.com/quoctann/collections/server/internal/media/app"
	"github.com/quoctann/collections/server/internal/platform/httpserver"
	"github.com/quoctann/collections/server/internal/webui"
)

type services struct {
	articles *articleapp.Service
	auth     *authapp.Service
	media    *mediaapp.Service
	ready    func(context.Context) error
	dist     fs.FS
}

func newRouter(publicURL string, trustedProxies []string, log *zap.Logger, s services) (http.Handler, error) {
	engine, err := httpserver.NewEngine(serviceName, trustedProxies, log)
	if err != nil {
		return nil, err
	}

	ui, err := webui.New(s.dist, publicURL, pages{s.articles})
	if err != nil {
		return nil, err
	}

	auth := authhttp.NewHandler(s.auth, strings.HasPrefix(publicURL, "https://"))

	engine.GET("/healthz", func(c *gin.Context) { c.String(http.StatusOK, "ok") })
	engine.GET("/readyz", func(c *gin.Context) {
		if err := s.ready(c.Request.Context()); err != nil {
			_ = c.Error(err)
			c.String(http.StatusServiceUnavailable, "not ready")

			return
		}

		c.String(http.StatusOK, "ok")
	})

	public := engine.Group("/api", httpserver.NoStore, httpserver.RequireOrigin(publicURL))
	admin := public.Group("/admin", auth.RequireUser)
	auth.Register(public)
	articlehttp.Register(public, admin, s.articles)
	mediahttp.Register(engine, admin, s.media)
	engine.NoRoute(ui.Handle)

	return engine, nil
}

// pages lets webui show pages without knowing the article feature.
type pages struct{ articles *articleapp.Service }

func (p pages) Find(ctx context.Context, slug string) (webui.Page, error) {
	found, err := p.articles.FindPublished(ctx, slug)
	if errors.Is(err, domain.ErrNotFound) {
		return webui.Page{}, webui.ErrNotFound
	}

	if err != nil {
		return webui.Page{}, err
	}

	return webui.Page{
		Slug:        found.Slug,
		Title:       found.Content.Title,
		PublishedAt: found.PublishedAt,
		Description: found.Content.Description(),
		ImagePath:   found.Content.PreviewImage(),
		InitialData: articlehttp.InitialData(found),
	}, nil
}
