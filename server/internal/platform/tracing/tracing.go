// Package tracing sends traces to an OTLP collector such as Alloy.
package tracing

import (
	"context"
	"fmt"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp"
	"go.opentelemetry.io/otel/propagation"
	"go.opentelemetry.io/otel/sdk/resource"
	"go.opentelemetry.io/otel/sdk/trace"
	semconv "go.opentelemetry.io/otel/semconv/v1.26.0"
)

// Setup always creates traces, so logs carry a trace_id, but only sends them when endpoint is set.
// Sending happens in the background: a collector that is down does not slow requests.
func Setup(ctx context.Context, service, endpoint string) (shutdown func(context.Context) error, err error) {
	options := []trace.TracerProviderOption{trace.WithResource(resource.NewSchemaless(semconv.ServiceName(service)))}

	if endpoint != "" {
		// The exporter reads OTEL_EXPORTER_OTLP_ENDPOINT and its related variables by itself
		exporter, err := otlptracehttp.New(ctx)
		if err != nil {
			return nil, fmt.Errorf("set up trace exporter: %w", err)
		}

		options = append(options, trace.WithBatcher(exporter))
	}

	provider := trace.NewTracerProvider(options...)
	otel.SetTracerProvider(provider)
	otel.SetTextMapPropagator(propagation.TraceContext{})

	return provider.Shutdown, nil
}
