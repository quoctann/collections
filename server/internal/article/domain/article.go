// Package domain holds what an article is and the rules it must follow.
package domain

import (
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

var (
	ErrNotFound      = errors.New("article not found")
	ErrDraftConflict = errors.New("draft was changed elsewhere")
	ErrNotPublished  = errors.New("article was never published")
	ErrSlugTaken     = errors.New("slug belongs to another article")
	ErrTitleRequired = errors.New("title is required")
	ErrInvalidGenre  = errors.New("unknown genre")
	ErrInvalidSlug   = errors.New("invalid slug")
	ErrInvalidBody   = errors.New("invalid body")
	ErrFieldTooLong  = errors.New("field is too long")
	ErrUnknownCover  = errors.New("cover image does not exist")
)

type Status string

const (
	StatusDraft     Status = "draft"
	StatusPublished Status = "published"
	StatusHidden    Status = "hidden"
)

// Genre is stored; the topic (literature, tech, art) follows from it and is only needed for display.
type Genre string

func (g Genre) Valid() bool {
	switch g {
	case "essay",
		"memoir",
		"critique",
		"reportage",
		"dev-blog",
		"science",
		"photography",
		"video",
		"graphics",
		"infographic":
		return true
	}

	return false
}

// Longest texts, in characters.
const (
	MaxTitle       = 300
	MaxSummary     = 500
	MaxLengthLabel = 40
)

// MediaPath is where stored pictures live on the site. Articles keep addresses that start with it.
const MediaPath = "/media/"

// Content is one version of an article: the draft, or what readers see.
type Content struct {
	Title    string
	Genre    Genre
	Featured bool
	// DropCap nil means it follows the topic.
	DropCap      *bool
	Summary      string
	CoverMediaID *string
	LengthLabel  *string
	Minutes      int
	Body         Node
	UpdatedAt    time.Time
}

// Check tells whether a draft may be stored. An empty title is fine until the article is published.
func (c Content) Check() error {
	if !c.Genre.Valid() {
		return ErrInvalidGenre
	}

	label := ""
	if c.LengthLabel != nil {
		label = *c.LengthLabel
	}

	for _, field := range []struct {
		name, value string
		limit       int
	}{
		{"title", c.Title, MaxTitle},
		{"summary", c.Summary, MaxSummary},
		{"length label", label, MaxLengthLabel},
	} {
		if utf8.RuneCountInString(field.value) > field.limit {
			return fmt.Errorf("%w: %s", ErrFieldTooLong, field.name)
		}
	}

	return CheckBody(c.Body)
}

// HasTitle is what an article needs before it can be published.
func (c Content) HasTitle() bool { return strings.TrimSpace(c.Title) != "" }

const descriptionLength = 160

// Description is the text of a link preview: the summary, or the opening of the article.
func (c Content) Description() string {
	if c.Summary != "" {
		return c.Summary
	}

	return Excerpt(c.Body, descriptionLength)
}

// PreviewImage is the picture of a link preview: the cover, or the first figure, or "".
func (c Content) PreviewImage() string {
	if c.CoverMediaID != nil {
		return MediaPath + *c.CoverMediaID
	}

	return FirstImage(c.Body)
}

// Article is what the writer works on.
type Article struct {
	ID uuid.UUID
	// Slug is empty until the article is published for the first time.
	Slug        string
	Status      Status
	PublishedAt *time.Time
	Draft       Content
	// HasUnpublishedChanges is also true for an article that was never published.
	HasUnpublishedChanges bool
}

// Published is an article as readers see it.
type Published struct {
	ID          uuid.UUID
	Slug        string
	PublishedAt time.Time
	Content     Content
}

// Headline is the part of a Content that lists show, without loading the article itself.
type Headline struct {
	Title       string
	Genre       Genre
	Featured    bool
	LengthLabel *string
	Minutes     int
}

// ShelfItem is one published article in the list readers see.
type ShelfItem struct {
	ID          uuid.UUID
	Slug        string
	PublishedAt time.Time
	Headline
}

// DeskItem is one article in the writer's list. The headline is that of the draft.
type DeskItem struct {
	ID                    uuid.UUID
	Slug                  string
	Status                Status
	PublishedAt           *time.Time
	HasUnpublishedChanges bool
	UpdatedAt             time.Time
	Headline
}

func (c Content) Headline() Headline {
	return Headline{
		Title:       c.Title,
		Genre:       c.Genre,
		Featured:    c.Featured,
		LengthLabel: c.LengthLabel,
		Minutes:     c.Minutes,
	}
}
