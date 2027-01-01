package main

import (
	"context"
	"errors"

	articlehttp "github.com/quoctann/collections/server/internal/article/adapter/http"
	articleapp "github.com/quoctann/collections/server/internal/article/app"
	"github.com/quoctann/collections/server/internal/article/domain"
	"github.com/quoctann/collections/server/internal/webui"
)

// pages lets webui show pages without knowing the article feature.
type pages struct{ articles *articleapp.Service }

func (p pages) Find(ctx context.Context, slug string) (webui.Page, error) {
	found, err := p.articles.FindPublished(ctx, slug)
	if errors.Is(err, domain.ErrNotFound) {
		return webui.Page{}, webui.ErrNotFound
	}

	if err != nil {
		return webui.Page{}, err
	}

	return webui.Page{
		Slug:        found.Slug,
		Title:       found.Content.Title,
		PublishedAt: found.PublishedAt,
		Description: found.Content.Description(),
		ImagePath:   found.Content.PreviewImage(),
		InitialData: articlehttp.InitialData(found),
	}, nil
}
