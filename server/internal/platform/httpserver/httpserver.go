// Package httpserver holds the HTTP parts that every feature shares.
package httpserver

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"
	"go.uber.org/zap"

	"github.com/quoctann/collections/server/internal/platform/api"
	"github.com/quoctann/collections/server/internal/platform/logger"
)

const contentSecurityPolicy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
	"img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"

// NewEngine returns a Gin engine with tracing, access logs, panic recovery and security headers.
func NewEngine(service string, trustedProxies []string, log *zap.Logger) (*gin.Engine, error) {
	gin.SetMode(gin.ReleaseMode)

	engine := gin.New()

	engine.RedirectTrailingSlash = false
	if err := engine.SetTrustedProxies(trustedProxies); err != nil {
		return nil, fmt.Errorf("TRUSTED_PROXIES: %w", err)
	}

	engine.Use(
		otelgin.Middleware(service, otelgin.WithFilter(func(r *http.Request) bool { return !isProbe(r.URL.Path) })),
		withLogger(log),
		accessLog,
		recovery,
		securityHeaders,
	)

	return engine, nil
}

func isProbe(path string) bool { return path == "/healthz" || path == "/readyz" }

// withLogger puts log in the context of the request: every layer below gets it with logger.From.
func withLogger(log *zap.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Request = c.Request.WithContext(logger.Into(c.Request.Context(), log))
		c.Next()
	}
}

func accessLog(c *gin.Context) {
	start := time.Now()

	c.Next()

	status := c.Writer.Status()
	if isProbe(c.Request.URL.Path) && status < http.StatusInternalServerError {
		return
	}

	log := logger.From(c.Request.Context()).With(
		zap.String("method", c.Request.Method),
		zap.String("path", c.Request.URL.Path),
		zap.Int("status", status),
		zap.Duration("duration", time.Since(start)),
		zap.Int("bytes", max(0, c.Writer.Size())),
	)

	if status < http.StatusInternalServerError {
		log.Info("request")
		return
	}

	log.Error("request failed", zap.Errors("errors", errorsOf(c)))
}

func errorsOf(c *gin.Context) []error {
	list := make([]error, 0, len(c.Errors))
	for _, err := range c.Errors {
		list = append(list, err.Err)
	}

	return list
}

func recovery(c *gin.Context) {
	defer func() {
		r := recover()
		if r == nil {
			return
		}

		if err, ok := r.(error); ok && errors.Is(err, http.ErrAbortHandler) {
			panic(r)
		}

		logger.From(c.Request.Context()).Error("panic", zap.Any("reason", r), zap.Stack("stack"))
		Internal(c, fmt.Errorf("panic: %v", r))
	}()

	c.Next()
}

func securityHeaders(c *gin.Context) {
	h := c.Writer.Header()
	h.Set("Content-Security-Policy", contentSecurityPolicy)
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
	c.Next()
}

// RequireOrigin blocks changes that another website asks the visitor's browser to make.
func RequireOrigin(origin string) gin.HandlerFunc {
	return func(c *gin.Context) {
		switch c.Request.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
		default:
			if c.GetHeader("Origin") != origin {
				Fail(c, http.StatusForbidden, api.ForbiddenOrigin, "request must come from this site")
				return
			}
		}

		c.Next()
	}
}

// NoStore keeps API answers out of caches: they change, and some are private.
func NoStore(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	c.Next()
}

// Fail ends the request with an error the client can recognise by its code.
func Fail(c *gin.Context, status int, code api.ErrorCode, message string) {
	c.AbortWithStatusJSON(status, api.Error{
		Code:    code,
		Message: message,
	})
}

// Internal records err for the log and tells the client nothing about it.
func Internal(c *gin.Context, err error) {
	_ = c.Error(err)
	if c.Writer.Written() {
		c.Abort()
		return
	}

	Fail(c, http.StatusInternalServerError, api.Internal, "something went wrong")
}

// ReadJSON decodes a body of at most limit bytes, or ends the request and returns false.
func ReadJSON(c *gin.Context, limit int64, into any) bool {
	err := json.NewDecoder(http.MaxBytesReader(c.Writer, c.Request.Body, limit)).Decode(into)

	var tooLarge *http.MaxBytesError
	switch {
	case err == nil:
		return true
	case errors.As(err, &tooLarge):
		Fail(c, http.StatusRequestEntityTooLarge, api.InvalidRequest, "request is too large")
	default:
		Fail(c, http.StatusBadRequest, api.InvalidRequest, "request body is not valid")
	}

	return false
}
