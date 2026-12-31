// Package apptest provides an in-memory article repository for fast tests.
package apptest

import (
	"context"
	"slices"
	"time"

	"github.com/google/uuid"

	"github.com/quoctann/collections/server/internal/article/domain"
)

type record struct {
	article   domain.Article
	published *domain.Content
}

type Memory struct {
	records map[uuid.UUID]*record
	slugs   map[string]uuid.UUID
	clock   time.Time
}

func NewMemory() *Memory {
	return &Memory{
		records: map[uuid.UUID]*record{},
		slugs:   map[string]uuid.UUID{},
		clock:   time.Date(2026, 12, 29, 3, 0, 0, 0, time.UTC),
	}
}

func (m *Memory) tick() time.Time {
	m.clock = m.clock.Add(time.Minute)

	return m.clock
}

func (m *Memory) ListPublished(context.Context) ([]domain.ShelfItem, error) {
	var list []domain.ShelfItem

	for _, r := range m.records {
		if r.article.Status == domain.StatusPublished {
			list = append(list, domain.ShelfItem{
				ID:          r.article.ID,
				Slug:        r.article.Slug,
				PublishedAt: *r.article.PublishedAt,
				Headline:    r.published.Headline(),
			})
		}
	}

	slices.SortFunc(list, func(a, b domain.ShelfItem) int { return b.PublishedAt.Compare(a.PublishedAt) })

	return list, nil
}

func (r *record) view() domain.Published {
	return domain.Published{
		ID:          r.article.ID,
		Slug:        r.article.Slug,
		PublishedAt: *r.article.PublishedAt,
		Content:     *r.published,
	}
}

func (m *Memory) FindPublished(_ context.Context, slug string) (domain.Published, error) {
	r := m.records[m.slugs[slug]]
	if r == nil || r.article.Status != domain.StatusPublished {
		return domain.Published{}, domain.ErrNotFound
	}

	return r.view(), nil
}

func (m *Memory) List(context.Context) ([]domain.DeskItem, error) {
	var list []domain.DeskItem

	for _, r := range m.records {
		a := r.article
		list = append(list, domain.DeskItem{
			ID:                    a.ID,
			Slug:                  a.Slug,
			Status:                a.Status,
			PublishedAt:           a.PublishedAt,
			HasUnpublishedChanges: a.HasUnpublishedChanges,
			UpdatedAt:             a.Draft.UpdatedAt,
			Headline:              a.Draft.Headline(),
		})
	}

	slices.SortFunc(list, func(a, b domain.DeskItem) int { return b.UpdatedAt.Compare(a.UpdatedAt) })

	return list, nil
}

func (m *Memory) Get(_ context.Context, id uuid.UUID) (domain.Article, error) {
	r := m.records[id]
	if r == nil {
		return domain.Article{}, domain.ErrNotFound
	}

	return r.article, nil
}

func (m *Memory) Create(_ context.Context, id uuid.UUID, draft domain.Content) error {
	draft.UpdatedAt = m.tick()
	m.records[id] = &record{
		article: domain.Article{
			ID:                    id,
			Status:                domain.StatusDraft,
			Draft:                 draft,
			HasUnpublishedChanges: true,
		},
	}

	return nil
}

func (m *Memory) read(id uuid.UUID, readAt time.Time) (*record, error) {
	r := m.records[id]
	if r == nil {
		return nil, domain.ErrNotFound
	}

	if !r.article.Draft.UpdatedAt.Equal(readAt) {
		return nil, domain.ErrDraftConflict
	}

	return r, nil
}

func (m *Memory) SaveDraft(_ context.Context, id uuid.UUID, readAt time.Time, draft domain.Content) error {
	r, err := m.read(id, readAt)
	if err != nil {
		return err
	}

	draft.UpdatedAt = m.tick()
	r.article.Draft, r.article.HasUnpublishedChanges = draft, true

	return nil
}

func (m *Memory) Publish(_ context.Context, id uuid.UUID, readAt time.Time, slug string) error {
	r, err := m.read(id, readAt)
	if err != nil {
		return err
	}

	if owner, taken := m.slugs[slug]; taken && owner != id {
		return domain.ErrSlugTaken
	}

	m.slugs[slug] = id
	content := r.article.Draft
	r.published = &content

	r.article.Slug, r.article.Status, r.article.HasUnpublishedChanges = slug, domain.StatusPublished, false
	if r.article.PublishedAt == nil {
		now := m.tick()
		r.article.PublishedAt = &now
	}

	return nil
}

func (m *Memory) SetStatus(_ context.Context, id uuid.UUID, status domain.Status) error {
	r := m.records[id]
	if r == nil {
		return domain.ErrNotFound
	}

	r.article.Status = status

	return nil
}
