package http

import (
	"time"

	openapi_types "github.com/oapi-codegen/runtime/types"

	"github.com/quoctann/collections/server/internal/article/domain"
	"github.com/quoctann/collections/server/internal/platform/api"
)

// Dates on the shelf follow the writer's calendar, wherever the server runs.
var vietnam = time.FixedZone("ICT", 7*60*60)

func toListItem(item domain.ShelfItem) api.ArticleListItem {
	return api.ArticleListItem{
		Id:          item.ID,
		Slug:        item.Slug,
		Title:       item.Title,
		Genre:       api.Genre(item.Genre),
		Minutes:     item.Minutes,
		Date:        toDate(item.PublishedAt),
		Featured:    item.Featured,
		LengthLabel: item.LengthLabel,
	}
}

// InitialData is what the web app finds inside the page of an article. It matches the API exactly,
// so the app can use it in place of an answer.
func InitialData(p domain.Published) any {
	return map[string]any{"article": toArticle(p)}
}

func toArticle(p domain.Published) api.Article {
	article := api.Article{
		Id:          p.ID,
		Slug:        p.Slug,
		Title:       p.Content.Title,
		Genre:       api.Genre(p.Content.Genre),
		Minutes:     p.Content.Minutes,
		Date:        toDate(p.PublishedAt),
		Featured:    p.Content.Featured,
		LengthLabel: p.Content.LengthLabel,
		DropCap:     p.Content.DropCap,
		Summary:     p.Content.Summary,
		Body:        fromNode(p.Content.Body),
	}

	if p.Content.CoverMediaID != nil {
		cover := domain.MediaPath + *p.Content.CoverMediaID
		article.CoverUrl = &cover
	}

	return article
}

func toAdminListItem(item domain.DeskItem) api.AdminArticleListItem {
	return api.AdminArticleListItem{
		Id:                    item.ID,
		Slug:                  optional(item.Slug),
		Title:                 item.Title,
		Genre:                 api.Genre(item.Genre),
		Minutes:               item.Minutes,
		LengthLabel:           item.LengthLabel,
		Featured:              item.Featured,
		Status:                api.ArticleStatus(item.Status),
		HasUnpublishedChanges: item.HasUnpublishedChanges,
		PublishedAt:           item.PublishedAt,
		UpdatedAt:             item.UpdatedAt,
	}
}

func toAdminArticle(a domain.Article) api.AdminArticle {
	d := a.Draft

	return api.AdminArticle{
		Id:                    a.ID,
		Slug:                  optional(a.Slug),
		Status:                api.ArticleStatus(a.Status),
		HasUnpublishedChanges: a.HasUnpublishedChanges,
		PublishedAt:           a.PublishedAt,
		Draft: api.Draft{
			Title:        d.Title,
			Genre:        api.Genre(d.Genre),
			Featured:     d.Featured,
			DropCap:      d.DropCap,
			Summary:      d.Summary,
			CoverMediaId: d.CoverMediaID,
			LengthLabel:  d.LengthLabel,
			Minutes:      d.Minutes,
			Body:         fromNode(d.Body),
			UpdatedAt:    d.UpdatedAt,
		},
	}
}

func toContent(r api.SaveDraftRequest) domain.Content {
	return domain.Content{
		Title:        r.Title,
		Genre:        domain.Genre(r.Genre),
		Featured:     r.Featured,
		DropCap:      r.DropCap,
		Summary:      r.Summary,
		CoverMediaID: optional(deref(r.CoverMediaId)),
		LengthLabel:  optional(deref(r.LengthLabel)),
		Body:         toNode(r.Body),
	}
}

func toNode(n api.ArticleNode) domain.Node {
	return domain.Node{
		Type:    n.Type,
		Attrs:   deref(n.Attrs),
		Text:    deref(n.Text),
		Content: mapAll(deref(n.Content), toNode),
		Marks: mapAll(
			deref(n.Marks),
			func(m api.ArticleMark) domain.Mark {
				return domain.Mark{
					Type:  m.Type,
					Attrs: deref(m.Attrs),
				}
			},
		),
	}
}

func fromNode(n domain.Node) api.ArticleNode {
	node := api.ArticleNode{
		Type: n.Type,
		Text: optional(n.Text),
	}

	if len(n.Attrs) > 0 {
		node.Attrs = &n.Attrs
	}

	if len(n.Content) > 0 {
		content := mapAll(n.Content, fromNode)
		node.Content = &content
	}

	if len(n.Marks) > 0 {
		marks := mapAll(n.Marks, func(m domain.Mark) api.ArticleMark {
			if len(m.Attrs) == 0 {
				return api.ArticleMark{Type: m.Type}
			}

			return api.ArticleMark{
				Type:  m.Type,
				Attrs: &m.Attrs,
			}
		})
		node.Marks = &marks
	}

	return node
}

func toDate(t time.Time) openapi_types.Date {
	return openapi_types.Date{Time: t.In(vietnam)}
}

func mapAll[From, To any](list []From, convert func(From) To) []To {
	out := make([]To, 0, len(list))
	for _, item := range list {
		out = append(out, convert(item))
	}

	return out
}

func deref[T any](p *T) T {
	if p == nil {
		var zero T
		return zero
	}

	return *p
}

func optional(s string) *string {
	if s == "" {
		return nil
	}

	return &s
}
