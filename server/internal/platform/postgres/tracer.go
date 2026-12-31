package postgres

import (
	"context"
	"errors"
	"strings"

	"github.com/jackc/pgx/v5"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/codes"
	"go.opentelemetry.io/otel/trace"
)

// tracer adds a span for each query to the trace of the request it belongs to. The values sent
// with a query stay out of the trace: they may be drafts or password hashes.
type tracer struct{}

var _ pgx.QueryTracer = tracer{}

func (tracer) TraceQueryStart(ctx context.Context, _ *pgx.Conn, data pgx.TraceQueryStartData) context.Context {
	// Queries outside a request, such as the readiness probe, would each start a trace of their own
	if !trace.SpanContextFromContext(ctx).IsValid() {
		return ctx
	}

	name := queryName(data.SQL)

	ctx, _ = otel.Tracer("postgres").Start(
		ctx,
		"postgres "+name,
		trace.WithSpanKind(trace.SpanKindClient),
		trace.WithAttributes(
			attribute.String("db.system.name", "postgresql"),
			attribute.String("db.operation.name", name),
		),
	)

	return context.WithValue(ctx, querySpan{}, trace.SpanFromContext(ctx))
}

func (tracer) TraceQueryEnd(ctx context.Context, _ *pgx.Conn, data pgx.TraceQueryEndData) {
	span, started := ctx.Value(querySpan{}).(trace.Span)
	if !started {
		return
	}

	// Finding nothing is an answer, not a failure
	if data.Err != nil && !errors.Is(data.Err, pgx.ErrNoRows) {
		span.RecordError(data.Err)
		span.SetStatus(codes.Error, "query failed")
	}

	span.End()
}

// querySpan marks the span started here, so that the span of the request is never ended by mistake.
type querySpan struct{}

// queryName returns the name sqlc writes above each query, or else the first word of the SQL.
func queryName(sql string) string {
	words := strings.Fields(sql)

	switch {
	case len(words) > 2 && words[0] == "--" && words[1] == "name:":
		return words[2]
	case len(words) > 0:
		return words[0]
	}

	return "query"
}
