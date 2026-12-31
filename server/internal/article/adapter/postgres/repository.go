// Package postgres stores articles in Postgres.
package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/quoctann/collections/server/internal/article/adapter/postgres/db"
	"github.com/quoctann/collections/server/internal/article/app"
	"github.com/quoctann/collections/server/internal/article/domain"
	"github.com/quoctann/collections/server/internal/platform/postgres"
)

type Repository struct {
	pool *pgxpool.Pool
	q    *db.Queries
}

var _ app.Repository = (*Repository)(nil)

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{
		pool: pool,
		q:    db.New(pool),
	}
}

func (r *Repository) ListPublished(ctx context.Context) ([]domain.ShelfItem, error) {
	rows, err := r.q.ListPublished(ctx)
	if err != nil {
		return nil, fmt.Errorf("list published articles: %w", err)
	}

	list := make([]domain.ShelfItem, 0, len(rows))
	for _, row := range rows {
		list = append(list, domain.ShelfItem{
			ID:          row.ID,
			Slug:        deref(row.Slug),
			PublishedAt: deref(row.PublishedAt),
			Headline: domain.Headline{
				Title:       row.Title,
				Genre:       domain.Genre(row.Genre),
				Featured:    row.Featured,
				Minutes:     int(row.Minutes),
				LengthLabel: row.LengthLabel,
			},
		})
	}

	return list, nil
}

func (r *Repository) FindPublished(ctx context.Context, slug string) (domain.Published, error) {
	row, err := r.q.FindPublished(ctx, slug)
	if err != nil {
		return domain.Published{}, notFound(err, "find published article")
	}

	content, err := toContent(row.ArticleContent)
	if err != nil {
		return domain.Published{}, err
	}

	return domain.Published{
		ID:          row.ID,
		Slug:        deref(row.Slug),
		PublishedAt: deref(row.PublishedAt),
		Content:     content,
	}, nil
}

func (r *Repository) List(ctx context.Context) ([]domain.DeskItem, error) {
	rows, err := r.q.ListArticles(ctx)
	if err != nil {
		return nil, fmt.Errorf("list articles: %w", err)
	}

	list := make([]domain.DeskItem, 0, len(rows))
	for _, row := range rows {
		list = append(list, domain.DeskItem{
			ID:                    row.ID,
			Slug:                  deref(row.Slug),
			Status:                domain.Status(row.Status),
			PublishedAt:           row.PublishedAt,
			HasUnpublishedChanges: row.HasUnpublishedChanges,
			UpdatedAt:             row.UpdatedAt,
			Headline: domain.Headline{
				Title:       row.Title,
				Genre:       domain.Genre(row.Genre),
				Featured:    row.Featured,
				Minutes:     int(row.Minutes),
				LengthLabel: row.LengthLabel,
			},
		})
	}

	return list, nil
}

func (r *Repository) Get(ctx context.Context, id uuid.UUID) (domain.Article, error) {
	row, err := r.q.GetArticle(ctx, id)
	if err != nil {
		return domain.Article{}, notFound(err, "get article")
	}

	draft, err := toContent(row.ArticleContent)
	if err != nil {
		return domain.Article{}, err
	}

	return domain.Article{
		ID:                    row.ID,
		Slug:                  deref(row.Slug),
		Status:                domain.Status(row.Status),
		PublishedAt:           row.PublishedAt,
		Draft:                 draft,
		HasUnpublishedChanges: row.HasUnpublishedChanges,
	}, nil
}

func (r *Repository) Create(ctx context.Context, id uuid.UUID, draft domain.Content) error {
	body, err := json.Marshal(draft.Body)
	if err != nil {
		return fmt.Errorf("encode body: %w", err)
	}

	return postgres.InTx(ctx, r.pool, func(tx pgx.Tx) error {
		q := r.q.WithTx(tx)
		if err := q.CreateArticle(ctx, id); err != nil {
			return fmt.Errorf("create article: %w", err)
		}

		err := q.CreateDraft(ctx, db.CreateDraftParams{
			ArticleID:    id,
			Title:        draft.Title,
			Genre:        string(draft.Genre),
			Featured:     draft.Featured,
			DropCap:      draft.DropCap,
			Summary:      draft.Summary,
			CoverMediaID: draft.CoverMediaID,
			Minutes:      int32(draft.Minutes),
			LengthLabel:  draft.LengthLabel,
			Body:         body,
		})
		if err != nil {
			return fmt.Errorf("create draft: %w", err)
		}

		return nil
	})
}

func (r *Repository) SaveDraft(ctx context.Context, id uuid.UUID, readAt time.Time, draft domain.Content) error {
	body, err := json.Marshal(draft.Body)
	if err != nil {
		return fmt.Errorf("encode body: %w", err)
	}

	saved, err := r.q.SaveDraft(ctx, db.SaveDraftParams{
		ArticleID:    id,
		ReadAt:       readAt,
		Title:        draft.Title,
		Genre:        string(draft.Genre),
		Featured:     draft.Featured,
		DropCap:      draft.DropCap,
		Summary:      draft.Summary,
		CoverMediaID: draft.CoverMediaID,
		Minutes:      int32(draft.Minutes),
		LengthLabel:  draft.LengthLabel,
		Body:         body,
	})
	if postgres.Violates(err, "article_contents_cover_media_id_fkey") {
		return domain.ErrUnknownCover
	}

	if err != nil {
		return fmt.Errorf("save draft: %w", err)
	}

	if saved == 1 {
		return nil
	}

	exists, err := r.q.ArticleExists(ctx, id)
	if err != nil {
		return fmt.Errorf("look up article: %w", err)
	}

	if !exists {
		return domain.ErrNotFound
	}

	return domain.ErrDraftConflict
}

func (r *Repository) Publish(ctx context.Context, id uuid.UUID, readAt time.Time, slug string) error {
	return postgres.InTx(ctx, r.pool, func(tx pgx.Tx) error {
		q := r.q.WithTx(tx)

		current, err := q.LockDraft(ctx, id)
		if err != nil {
			return notFound(err, "lock draft")
		}

		if !current.Equal(readAt) {
			return domain.ErrDraftConflict
		}

		owner, err := q.ClaimSlug(ctx, db.ClaimSlugParams{
			Slug:      slug,
			ArticleID: id,
		})
		if err != nil {
			return fmt.Errorf("claim slug: %w", err)
		}

		if owner != id {
			return domain.ErrSlugTaken
		}

		if err := q.CopyDraftToPublished(ctx, id); err != nil {
			return fmt.Errorf("copy draft: %w", err)
		}

		if err := q.MarkPublished(ctx, db.MarkPublishedParams{
			ID:   id,
			Slug: &slug,
		}); err != nil {
			return fmt.Errorf("mark published: %w", err)
		}

		return nil
	})
}

func (r *Repository) SetStatus(ctx context.Context, id uuid.UUID, status domain.Status) error {
	changed, err := r.q.SetStatus(ctx, db.SetStatusParams{
		ID:     id,
		Status: string(status),
	})
	if err != nil {
		return fmt.Errorf("set status: %w", err)
	}

	if changed == 0 {
		return domain.ErrNotFound
	}

	return nil
}

func toContent(row db.ArticleContent) (domain.Content, error) {
	var body domain.Node
	if err := json.Unmarshal(row.Body, &body); err != nil {
		return domain.Content{}, fmt.Errorf("decode body: %w", err)
	}

	return domain.Content{
		Title:        row.Title,
		Genre:        domain.Genre(row.Genre),
		Featured:     row.Featured,
		DropCap:      row.DropCap,
		Summary:      row.Summary,
		CoverMediaID: row.CoverMediaID,
		LengthLabel:  row.LengthLabel,
		Minutes:      int(row.Minutes),
		Body:         body,
		UpdatedAt:    row.UpdatedAt,
	}, nil
}

func notFound(err error, action string) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ErrNotFound
	}

	return fmt.Errorf("%s: %w", action, err)
}

func deref[T any](p *T) T {
	if p == nil {
		var zero T
		return zero
	}

	return *p
}
