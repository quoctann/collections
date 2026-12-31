package httpserver_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/sdk/trace"
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
	"go.uber.org/zap/zaptest/observer"

	"github.com/quoctann/collections/server/internal/platform/httpserver"
	"github.com/quoctann/collections/server/internal/platform/logger"
)

func serve(t *testing.T, handler gin.HandlerFunc) *observer.ObservedLogs {
	t.Helper()
	otel.SetTracerProvider(trace.NewTracerProvider())

	core, logs := observer.New(zapcore.InfoLevel)

	engine, err := httpserver.NewEngine("test", nil, zap.New(core))
	if err != nil {
		t.Fatal(err)
	}

	engine.GET("/x", handler)
	engine.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/x", nil))

	return logs
}

func TestLogger_FromContextSharesTheTraceOfTheRequest(t *testing.T) {
	logs := serve(t, func(c *gin.Context) {
		// Any layer that is given the context can do this
		logger.From(c.Request.Context()).Info("deep inside")
	})

	inside := logs.FilterMessage("deep inside").All()
	access := logs.FilterMessage("request").All()

	if len(inside) != 1 || len(access) != 1 {
		t.Fatalf("logs = %v", logs.All())
	}

	id := inside[0].ContextMap()["trace_id"]
	if id == nil || id != access[0].ContextMap()["trace_id"] {
		t.Errorf("trace_id: %v inside, %v in the access log", id, access[0].ContextMap()["trace_id"])
	}
}

func TestPanic_IsLoggedWithItsStackAndTrace(t *testing.T) {
	logs := serve(t, func(*gin.Context) { panic("vỡ") })

	entries := logs.FilterMessage("panic").All()
	if len(entries) != 1 {
		t.Fatalf("logs = %v", logs.All())
	}

	fields := entries[0].ContextMap()
	stack, _ := fields["stack"].(string)

	if fields["trace_id"] == nil || !strings.Contains(stack, "httpserver_test.go") {
		t.Errorf("fields = %v", fields)
	}
}
