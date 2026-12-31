package app_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/quoctann/collections/server/internal/article/app"
	"github.com/quoctann/collections/server/internal/article/apptest"
	"github.com/quoctann/collections/server/internal/article/domain"
)

var ctx = context.Background()

func content(title string) domain.Content {
	return domain.Content{
		Title: title,
		Genre: "essay",
		Body:  domain.EmptyBody(),
	}
}

func write(t *testing.T, s *app.Service, title string) domain.Article {
	t.Helper()

	a, err := s.Create(ctx)
	if err != nil {
		t.Fatal(err)
	}

	a, err = s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, content(title))
	if err != nil {
		t.Fatal(err)
	}

	return a
}

func publish(t *testing.T, s *app.Service, a domain.Article, slug string) domain.Article {
	t.Helper()

	a, err := s.Publish(ctx, a.ID, a.Draft.UpdatedAt, slug)
	if err != nil {
		t.Fatal(err)
	}

	return a
}

func newService() *app.Service { return app.NewService(apptest.NewMemory()) }

func TestCreate_StartsAsAnEmptyEssayDraft(t *testing.T) {
	a, err := newService().Create(ctx)
	if err != nil || a.ID == uuid.Nil || a.Status != domain.StatusDraft || a.Slug != "" || a.Draft.Genre != "essay" ||
		a.Draft.Body.Type != "doc" ||
		a.Draft.Minutes != 1 {
		t.Fatalf("got %+v, %v", a, err)
	}
}

func TestSaveDraft_DoesNotChangeWhatReadersSee(t *testing.T) {
	s := newService()
	a := publish(t, s, write(t, s, "Gió chướng"), "")

	a, err := s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, content("Gió chướng, bản sửa"))
	if err != nil || !a.HasUnpublishedChanges {
		t.Fatalf("got %+v, %v", a, err)
	}

	if p, err := s.FindPublished(ctx, "gio-chuong"); err != nil || p.Content.Title != "Gió chướng" {
		t.Errorf("readers see %q, %v", p.Content.Title, err)
	}
}

func TestSaveDraft_ReportsConflictInsteadOfOverwriting(t *testing.T) {
	s := newService()

	a := write(t, s, "Bản đầu")
	if _, err := s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, content("Từ điện thoại")); err != nil {
		t.Fatal(err)
	}

	if _, err := s.SaveDraft(
		ctx,
		a.ID,
		a.Draft.UpdatedAt,
		content("Từ máy tính"),
	); !errors.Is(err, domain.ErrDraftConflict) {
		t.Fatalf("got %v, want ErrDraftConflict", err)
	}

	if got, _ := s.Get(ctx, a.ID); got.Draft.Title != "Từ điện thoại" {
		t.Errorf("draft was overwritten: %q", got.Draft.Title)
	}
}

func TestSaveDraft_RejectsBadContent(t *testing.T) {
	s := newService()
	a := write(t, s, "x")
	bad := content("x")

	bad.Body = domain.Node{Type: "iframe"}
	if _, err := s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, bad); !errors.Is(err, domain.ErrInvalidBody) {
		t.Errorf("body: %v", err)
	}

	bad = content("x")

	bad.Genre = "poem"
	if _, err := s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, bad); !errors.Is(err, domain.ErrInvalidGenre) {
		t.Errorf("genre: %v", err)
	}

	long := func(n int) string { return strings.Repeat("ữ", n) }
	label := long(domain.MaxLengthLabel + 1)

	for name, change := range map[string]func(*domain.Content){
		"title":        func(c *domain.Content) { c.Title = long(domain.MaxTitle + 1) },
		"summary":      func(c *domain.Content) { c.Summary = long(domain.MaxSummary + 1) },
		"length label": func(c *domain.Content) { c.LengthLabel = &label },
	} {
		bad = content("x")
		change(&bad)

		if _, err := s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, bad); !errors.Is(err, domain.ErrFieldTooLong) {
			t.Errorf("%s: %v", name, err)
		}
	}

	if _, err := s.SaveDraft(ctx, a.ID, a.Draft.UpdatedAt, content(long(domain.MaxTitle))); err != nil {
		t.Errorf("longest title: %v", err)
	}
}

func TestPublish_PutsTheArticleOnTheShelf(t *testing.T) {
	s := newService()

	a := publish(t, s, write(t, s, "Căn gác của ngoại"), "")
	if a.Slug != "can-gac-cua-ngoai" || a.Status != domain.StatusPublished || a.PublishedAt == nil ||
		a.HasUnpublishedChanges {
		t.Fatalf("got %+v", a)
	}

	if list, _ := s.ListPublished(ctx); len(list) != 1 {
		t.Errorf("shelf has %d", len(list))
	}
}

func TestPublish_NeedsATitle(t *testing.T) {
	s := newService()

	a := write(t, s, "  ")
	if _, err := s.Publish(ctx, a.ID, a.Draft.UpdatedAt, ""); !errors.Is(err, domain.ErrTitleRequired) {
		t.Errorf("got %v", err)
	}
}

func TestPublish_AddsASuffixWhenTheSlugIsTaken(t *testing.T) {
	s := newService()
	publish(t, s, write(t, s, "Gió chướng"), "")

	if a := publish(t, s, write(t, s, "Gió chướng"), ""); a.Slug != "gio-chuong-2" {
		t.Errorf("second: %q", a.Slug)
	}

	if a := publish(t, s, write(t, s, "Khác"), "gio-chuong"); a.Slug != "gio-chuong-3" {
		t.Errorf("typed: %q", a.Slug)
	}
}

func TestPublish_KeepsSlugAndDateWhenTitleChanges(t *testing.T) {
	s := newService()
	first := publish(t, s, write(t, s, "Gió chướng"), "")

	a, err := s.SaveDraft(ctx, first.ID, first.Draft.UpdatedAt, content("Tựa khác hẳn"))
	if err != nil {
		t.Fatal(err)
	}

	a = publish(t, s, a, "")
	if a.Slug != "gio-chuong" || !a.PublishedAt.Equal(*first.PublishedAt) {
		t.Errorf("got %q at %v", a.Slug, a.PublishedAt)
	}
}

func TestPublish_OldSlugStillFindsTheArticleAndStaysReserved(t *testing.T) {
	s := newService()
	a := publish(t, s, write(t, s, "Gió chướng"), "")
	publish(t, s, a, "mua-gio")

	if p, err := s.FindPublished(ctx, "gio-chuong"); err != nil || p.Slug != "mua-gio" {
		t.Errorf("old slug: %q, %v", p.Slug, err)
	}

	if b := publish(t, s, write(t, s, "Gió chướng"), ""); b.Slug != "gio-chuong-2" {
		t.Errorf("old slug was given away: %q", b.Slug)
	}
}

func TestPublish_RejectsBadSlugAndStaleDraft(t *testing.T) {
	s := newService()

	a := write(t, s, "Gió chướng")
	if _, err := s.Publish(ctx, a.ID, a.Draft.UpdatedAt, "api"); !errors.Is(err, domain.ErrInvalidSlug) {
		t.Errorf("slug: %v", err)
	}

	if _, err := s.Publish(ctx, a.ID, a.Draft.UpdatedAt.Add(-1), ""); !errors.Is(err, domain.ErrDraftConflict) {
		t.Errorf("stale: %v", err)
	}
}

func TestSetVisible_HidesAndShowsAgain(t *testing.T) {
	s := newService()

	a := write(t, s, "Gió chướng")
	if _, err := s.SetVisible(ctx, a.ID, true); !errors.Is(err, domain.ErrNotPublished) {
		t.Fatalf("draft: %v", err)
	}

	publish(t, s, a, "")

	if a, err := s.SetVisible(ctx, a.ID, false); err != nil || a.Status != domain.StatusHidden {
		t.Fatalf("hide: %v %v", a.Status, err)
	}

	if _, err := s.FindPublished(ctx, "gio-chuong"); !errors.Is(err, domain.ErrNotFound) {
		t.Errorf("hidden article is still readable: %v", err)
	}

	if a, err := s.SetVisible(ctx, a.ID, true); err != nil || a.Status != domain.StatusPublished {
		t.Errorf("show: %v %v", a.Status, err)
	}
}
