package app

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/quoctann/collections/server/internal/article/domain"
)

// Repository stores articles. SaveDraft and Publish return domain.ErrDraftConflict when the draft
// is no longer the one read at readAt; Publish returns domain.ErrSlugTaken when another article
// uses, or once used, the slug.
type Repository interface {
	ListPublished(ctx context.Context) ([]domain.ShelfItem, error)
	FindPublished(ctx context.Context, slug string) (domain.Published, error)
	List(ctx context.Context) ([]domain.DeskItem, error)
	Get(ctx context.Context, id uuid.UUID) (domain.Article, error)
	Create(ctx context.Context, id uuid.UUID, draft domain.Content) error
	SaveDraft(ctx context.Context, id uuid.UUID, readAt time.Time, draft domain.Content) error
	Publish(ctx context.Context, id uuid.UUID, readAt time.Time, slug string) error
	SetStatus(ctx context.Context, id uuid.UUID, status domain.Status) error
}
