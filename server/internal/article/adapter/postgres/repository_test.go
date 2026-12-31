package postgres_test

import (
	"context"
	"errors"
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/quoctann/collections/server/internal/article/adapter/postgres"
	"github.com/quoctann/collections/server/internal/article/app"
	"github.com/quoctann/collections/server/internal/article/domain"
	"github.com/quoctann/collections/server/internal/platform/postgres/postgrestest"
)

func TestRepository(t *testing.T) {
	ctx := context.Background()
	repo := postgres.NewRepository(postgrestest.New(t))
	s := app.NewService(repo)

	write := func(t *testing.T, title string) domain.Article {
		t.Helper()

		a, err := s.Create(ctx)
		if err != nil {
			t.Fatal(err)
		}

		a, err = s.SaveDraft(
			ctx,
			a.ID,
			a.Draft.UpdatedAt,
			domain.Content{
				Title: title,
				Genre: "essay",
				Body:  domain.EmptyBody(),
			},
		)
		if err != nil {
			t.Fatal(err)
		}

		return a
	}

	t.Run("keeps every field", func(t *testing.T) {
		a := write(t, "x")
		on, label := true, "3 ảnh"
		want := domain.Content{
			Title:       "Nắng xiên khoai",
			Genre:       "photography",
			Featured:    true,
			DropCap:     &on,
			Summary:     "Tóm tắt",
			LengthLabel: &label,
			Minutes:     1,
			Body: domain.Node{
				Type:    "doc",
				Content: []domain.Node{{Type: "figure", Attrs: map[string]any{"src": "/media/ab", "width": 1600.0}}},
			},
		}

		a, err := s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, want)
		if err != nil {
			t.Fatal(err)
		}

		if a, err = s.Publish(ctx, a.ID, a.Draft.UpdatedAt, ""); err != nil || a.HasUnpublishedChanges {
			t.Fatalf("publish: %+v %v", a, err)
		}

		p, err := s.FindPublished(ctx, "nang-xien-khoai")
		if err != nil {
			t.Fatal(err)
		}

		want.UpdatedAt = p.Content.UpdatedAt
		if !reflect.DeepEqual(p.Content, want) {
			t.Errorf("got  %+v\nwant %+v", p.Content, want)
		}
	})

	t.Run("draft stays private and conflicts are reported", func(t *testing.T) {
		a := write(t, "Riêng tư")
		if _, err := s.FindPublished(ctx, "rieng-tu"); !errors.Is(err, domain.ErrNotFound) {
			t.Errorf("draft is readable: %v", err)
		}

		if err := repo.SaveDraft(
			ctx,
			a.ID,
			a.Draft.UpdatedAt.Add(-time.Microsecond),
			a.Draft,
		); !errors.Is(err, domain.ErrDraftConflict) {
			t.Errorf("save: %v", err)
		}

		if err := repo.Publish(
			ctx,
			a.ID,
			a.Draft.UpdatedAt.Add(-time.Microsecond),
			"rieng-tu",
		); !errors.Is(err, domain.ErrDraftConflict) {
			t.Errorf("publish: %v", err)
		}

		if err := repo.SaveDraft(ctx, uuid.New(), a.Draft.UpdatedAt, a.Draft); !errors.Is(err, domain.ErrNotFound) {
			t.Errorf("unknown: %v", err)
		}
	})

	t.Run("old slug finds the article and stays taken", func(t *testing.T) {
		a := write(t, "Tên cũ")
		for _, slug := range []string{"", "ten-moi"} {
			if _, err := s.Publish(ctx, a.ID, a.Draft.UpdatedAt, slug); err != nil {
				t.Fatal(err)
			}
		}

		if p, err := s.FindPublished(ctx, "ten-cu"); err != nil || p.Slug != "ten-moi" {
			t.Errorf("got %q, %v", p.Slug, err)
		}

		if b := write(t, "Tên cũ"); true {
			b, err := s.Publish(ctx, b.ID, b.Draft.UpdatedAt, "")
			if err != nil || b.Slug != "ten-cu-2" {
				t.Errorf("got %q, %v", b.Slug, err)
			}
		}
	})

	t.Run("same title published at the same time", func(t *testing.T) {
		articles := []domain.Article{write(t, "Song song"), write(t, "Song song"), write(t, "Song song")}

		var wg sync.WaitGroup

		slugs := make([]string, len(articles))
		for i, a := range articles {
			wg.Go(func() {
				got, err := s.Publish(ctx, a.ID, a.Draft.UpdatedAt, "")
				if err != nil {
					t.Error(err)
				}

				slugs[i] = got.Slug
			})
		}

		wg.Wait()

		seen := map[string]bool{}
		for _, slug := range slugs {
			if seen[slug] {
				t.Errorf("slug given twice: %v", slugs)
			}

			seen[slug] = true
		}
	})

	t.Run("hidden article leaves the shelf", func(t *testing.T) {
		a := write(t, "Sẽ ẩn")
		if _, err := s.Publish(ctx, a.ID, a.Draft.UpdatedAt, ""); err != nil {
			t.Fatal(err)
		}

		if _, err := s.SetVisible(ctx, a.ID, false); err != nil {
			t.Fatal(err)
		}

		list, err := s.ListPublished(ctx)
		if err != nil || len(list) == 0 {
			t.Fatalf("shelf: %d, %v", len(list), err)
		}

		for i, p := range list {
			if p.ID == a.ID {
				t.Error("still on the shelf")
			}

			if i > 0 && p.PublishedAt.After(list[i-1].PublishedAt) {
				t.Error("shelf is not newest first")
			}
		}

		if all, err := s.List(ctx); err != nil || len(all) <= len(list) {
			t.Errorf("writer sees %d, %v", len(all), err)
		}
	})

	t.Run("unknown cover", func(t *testing.T) {
		a, cover := write(t, "Bìa"), "khong-co"

		a.Draft.CoverMediaID = &cover
		if err := repo.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, a.Draft); !errors.Is(err, domain.ErrUnknownCover) {
			t.Errorf("got %v", err)
		}
	})
}
