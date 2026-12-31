// Package app holds the article use cases and the ports they need.
package app

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/quoctann/collections/server/internal/article/domain"
)

const maxSlugAttempts = 100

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

type Service struct{ repo Repository }

func NewService(repo Repository) *Service { return &Service{repo: repo} }

// ListPublished returns the shelf, newest first.
func (s *Service) ListPublished(ctx context.Context) ([]domain.ShelfItem, error) {
	return s.repo.ListPublished(ctx)
}

// FindPublished also accepts a slug the article used before; the result carries the current one.
func (s *Service) FindPublished(ctx context.Context, slug string) (domain.Published, error) {
	return s.repo.FindPublished(ctx, slug)
}

// List returns every article for the writer, last edited first.
func (s *Service) List(ctx context.Context) ([]domain.DeskItem, error) {
	return s.repo.List(ctx)
}

func (s *Service) Get(ctx context.Context, id uuid.UUID) (domain.Article, error) {
	return s.repo.Get(ctx, id)
}

func (s *Service) Create(ctx context.Context) (domain.Article, error) {
	id, err := uuid.NewV7()
	if err != nil {
		return domain.Article{}, err
	}

	body := domain.EmptyBody()

	draft := domain.Content{
		Genre:   "essay",
		Body:    body,
		Minutes: domain.ReadingMinutes(body),
	}

	if err := s.repo.Create(ctx, id, draft); err != nil {
		return domain.Article{}, err
	}

	return s.repo.Get(ctx, id)
}

// SaveDraft stores the draft the writer has on screen. Readers keep seeing the published version.
func (s *Service) SaveDraft(
	ctx context.Context,
	id uuid.UUID,
	readAt time.Time,
	draft domain.Content,
) (domain.Article, error) {
	if err := draft.Check(); err != nil {
		return domain.Article{}, err
	}

	draft.Minutes = domain.ReadingMinutes(draft.Body)
	if err := s.repo.SaveDraft(ctx, id, readAt, draft); err != nil {
		return domain.Article{}, err
	}

	return s.repo.Get(ctx, id)
}

// Publish shows the current draft to readers. An empty slug means: derive it from the title the
// first time, keep it afterwards.
func (s *Service) Publish(ctx context.Context, id uuid.UUID, readAt time.Time, slug string) (domain.Article, error) {
	article, err := s.repo.Get(ctx, id)
	if err != nil {
		return domain.Article{}, err
	}

	if !article.Draft.HasTitle() {
		return domain.Article{}, domain.ErrTitleRequired
	}

	wanted := article.Draft.Title
	switch {
	case slug != "":
		if err := domain.CheckSlug(slug); err != nil {
			return domain.Article{}, err
		}

		wanted = slug
	case article.Slug != "":
		wanted = article.Slug
	}

	for attempt := 1; attempt <= maxSlugAttempts; attempt++ {
		err = s.repo.Publish(ctx, id, readAt, domain.SlugCandidate(wanted, attempt))
		if err == nil {
			return s.repo.Get(ctx, id)
		}

		if !errors.Is(err, domain.ErrSlugTaken) {
			return domain.Article{}, err
		}
	}

	return domain.Article{}, err
}

// SetVisible hides a published article or puts it back on the shelf.
func (s *Service) SetVisible(ctx context.Context, id uuid.UUID, visible bool) (domain.Article, error) {
	article, err := s.repo.Get(ctx, id)
	if err != nil {
		return domain.Article{}, err
	}

	if article.Status == domain.StatusDraft {
		return domain.Article{}, domain.ErrNotPublished
	}

	status := domain.StatusHidden
	if visible {
		status = domain.StatusPublished
	}

	if err := s.repo.SetStatus(ctx, id, status); err != nil {
		return domain.Article{}, err
	}

	return s.repo.Get(ctx, id)
}
