// Package http exposes articles to readers and to the writer.
package http

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/quoctann/collections/server/internal/article/app"
	"github.com/quoctann/collections/server/internal/article/domain"
	"github.com/quoctann/collections/server/internal/platform/api"
	"github.com/quoctann/collections/server/internal/platform/httpserver"
)

const (
	maxDraftBytes = 4 << 20
	maxSmallBytes = 4 << 10
)

type handler struct{ articles *app.Service }

// Register adds the public routes to public and the writer's routes to admin.
func Register(public, admin gin.IRouter, articles *app.Service) {
	h := handler{articles}
	public.GET("/articles", h.list)
	public.GET("/articles/:slug", h.get)

	admin.GET("/articles", h.adminList)
	admin.POST("/articles", h.create)
	admin.GET("/articles/:id", h.adminGet)
	admin.PUT("/articles/:id/draft", h.saveDraft)
	admin.POST("/articles/:id/publish", h.publish)
	admin.PUT("/articles/:id/visibility", h.setVisibility)
}

func (h handler) list(c *gin.Context) {
	articles, err := h.articles.ListPublished(c.Request.Context())
	if err != nil {
		fail(c, err)
		return
	}

	c.JSON(http.StatusOK, mapAll(articles, toListItem))
}

func (h handler) get(c *gin.Context) {
	article, err := h.articles.FindPublished(c.Request.Context(), c.Param("slug"))
	if err != nil {
		fail(c, err)
		return
	}

	c.JSON(http.StatusOK, toArticle(article))
}

func (h handler) adminList(c *gin.Context) {
	articles, err := h.articles.List(c.Request.Context())
	if err != nil {
		fail(c, err)
		return
	}

	c.JSON(http.StatusOK, mapAll(articles, toAdminListItem))
}

func (h handler) create(c *gin.Context) {
	article, err := h.articles.Create(c.Request.Context())
	respond(c, http.StatusCreated, article, err)
}

func (h handler) adminGet(c *gin.Context) {
	id, ok := articleID(c)
	if !ok {
		return
	}

	article, err := h.articles.Get(c.Request.Context(), id)
	respond(c, http.StatusOK, article, err)
}

func (h handler) saveDraft(c *gin.Context) {
	id, ok := articleID(c)

	var request api.SaveDraftRequest
	if !ok || !httpserver.ReadJSON(c, maxDraftBytes, &request) {
		return
	}

	article, err := h.articles.SaveDraft(c.Request.Context(), id, request.UpdatedAt, toContent(request))
	respond(c, http.StatusOK, article, err)
}

func (h handler) publish(c *gin.Context) {
	id, ok := articleID(c)

	var request api.PublishRequest
	if !ok || !httpserver.ReadJSON(c, maxSmallBytes, &request) {
		return
	}

	article, err := h.articles.Publish(c.Request.Context(), id, request.UpdatedAt, deref(request.Slug))
	respond(c, http.StatusOK, article, err)
}

func (h handler) setVisibility(c *gin.Context) {
	id, ok := articleID(c)

	var request api.VisibilityRequest
	if !ok || !httpserver.ReadJSON(c, maxSmallBytes, &request) {
		return
	}

	article, err := h.articles.SetVisible(c.Request.Context(), id, request.Visible)
	respond(c, http.StatusOK, article, err)
}

func articleID(c *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		fail(c, domain.ErrNotFound)
	}

	return id, err == nil
}

func respond(c *gin.Context, status int, article domain.Article, err error) {
	if err != nil {
		fail(c, err)
		return
	}

	c.JSON(status, toAdminArticle(article))
}

func fail(c *gin.Context, err error) {
	switch {
	case errors.Is(err, domain.ErrNotFound):
		httpserver.Fail(c, http.StatusNotFound, api.NotFound, err.Error())
	case errors.Is(err, domain.ErrDraftConflict):
		httpserver.Fail(c, http.StatusConflict, api.DraftConflict, err.Error())
	case errors.Is(err, domain.ErrNotPublished):
		httpserver.Fail(c, http.StatusConflict, api.NotPublished, err.Error())
	case errors.Is(err, domain.ErrTitleRequired):
		httpserver.Fail(c, http.StatusUnprocessableEntity, api.TitleRequired, err.Error())
	case errors.Is(err, domain.ErrInvalidSlug):
		httpserver.Fail(c, http.StatusUnprocessableEntity, api.InvalidSlug, err.Error())
	case errors.Is(err, domain.ErrInvalidBody):
		httpserver.Fail(c, http.StatusBadRequest, api.InvalidBody, err.Error())
	case errors.Is(err, domain.ErrInvalidGenre),
		errors.Is(err, domain.ErrFieldTooLong),
		errors.Is(err, domain.ErrUnknownCover):
		httpserver.Fail(c, http.StatusBadRequest, api.InvalidRequest, err.Error())
	default:
		httpserver.Internal(c, err)
	}
}
