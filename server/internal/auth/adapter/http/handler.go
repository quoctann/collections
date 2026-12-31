// Package http signs the writer in and out, and guards the writer's routes.
package http

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/quoctann/collections/server/internal/auth/app"
	"github.com/quoctann/collections/server/internal/platform/api"
	"github.com/quoctann/collections/server/internal/platform/httpserver"
)

const maxLoginBytes = 4 << 10

type Handler struct {
	auth   *app.Service
	secure bool
	cookie string
}

// NewHandler sets secure cookies unless the site runs on plain HTTP during development.
func NewHandler(auth *app.Service, secure bool) *Handler {
	h := &Handler{
		auth:   auth,
		secure: secure,
		cookie: "session",
	}

	if secure {
		// Browsers only accept this prefix from the exact host over HTTPS
		h.cookie = "__Host-session"
	}

	return h
}

func (h *Handler) Register(public gin.IRouter) {
	public.GET("/session", h.get)
	public.POST("/session", h.login)
	public.DELETE("/session", h.logout)
}

// RequireUser stops requests that have no live session.
func (h *Handler) RequireUser(c *gin.Context) {
	if _, ok := h.user(c); ok {
		c.Next()
	}
}

func (h *Handler) get(c *gin.Context) {
	if user, ok := h.user(c); ok {
		c.JSON(http.StatusOK, api.Session{Username: user.Username})
	}
}

func (h *Handler) login(c *gin.Context) {
	var request api.LoginRequest
	if !httpserver.ReadJSON(c, maxLoginBytes, &request) {
		return
	}

	token, user, err := h.auth.Login(c.Request.Context(), request.Username, request.Password, c.ClientIP())
	switch {
	case err == nil:
		h.setCookie(c, token, int(app.SessionLifetime.Seconds()))
		c.JSON(http.StatusOK, api.Session{Username: user.Username})
	case errors.Is(err, app.ErrInvalidCredentials):
		httpserver.Fail(c, http.StatusUnauthorized, api.InvalidCredentials, err.Error())
	case errors.Is(err, app.ErrTooManyAttempts):
		httpserver.Fail(c, http.StatusTooManyRequests, api.TooManyAttempts, err.Error())
	default:
		httpserver.Internal(c, err)
	}
}

func (h *Handler) logout(c *gin.Context) {
	if token, err := c.Cookie(h.cookie); err == nil {
		if err := h.auth.Logout(c.Request.Context(), token); err != nil {
			httpserver.Internal(c, err)
			return
		}
	}

	h.setCookie(c, "", -1)
	c.Status(http.StatusNoContent)
}

func (h *Handler) user(c *gin.Context) (app.User, bool) {
	token, _ := c.Cookie(h.cookie)

	user, err := h.auth.Authenticate(c.Request.Context(), token)
	switch {
	case err == nil:
		return user, true
	case errors.Is(err, app.ErrUnauthorized):
		httpserver.Fail(c, http.StatusUnauthorized, api.Unauthorized, err.Error())
	default:
		httpserver.Internal(c, err)
	}

	return app.User{}, false
}

func (h *Handler) setCookie(c *gin.Context, value string, maxAge int) {
	http.SetCookie(c.Writer, &http.Cookie{ //nolint:gosec // Secure is off only on plain HTTP during development
		Name:     h.cookie,
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   h.secure,
		SameSite: http.SameSiteLaxMode,
	})
}
