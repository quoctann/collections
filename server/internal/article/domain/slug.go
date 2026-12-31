package domain

import (
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"
)

const (
	MaxSlugLength = 80
	fallbackSlug  = "bai-viet"
)

var slugPattern = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

// Articles live right after the domain name, so they cannot use the name of a top-level route.
var reservedSlugs = []string{"api", "assets", "media", "login", "write", "about", "healthz", "readyz"}

// Slugify turns a title into a slug. It returns "" when the title has no letters or digits.
func Slugify(title string) string {
	var b strings.Builder

	for _, r := range norm.NFD.String(strings.ToLower(title)) {
		switch {
		case r == 'đ':
			b.WriteRune('d')
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9':
			b.WriteRune(r)
		case unicode.Is(unicode.Mn, r):
			// Diacritics disappear without splitting the word
		default:
			b.WriteRune(' ')
		}
	}

	slug := ""
	for _, word := range strings.Fields(b.String()) {
		if slug == "" {
			slug = word[:min(len(word), MaxSlugLength)]
			continue
		}

		if len(slug)+1+len(word) > MaxSlugLength {
			break
		}

		slug += "-" + word
	}

	return slug
}

// CheckSlug validates a slug the writer typed.
func CheckSlug(slug string) error {
	if len(slug) > MaxSlugLength || !slugPattern.MatchString(slug) || slices.Contains(reservedSlugs, slug) {
		return ErrInvalidSlug
	}

	return nil
}

// SlugCandidate returns the nth slug to try for a title or a slug: "x", "x-2", "x-3"...
func SlugCandidate(title string, attempt int) string {
	slug := Slugify(title)
	if slug == "" {
		slug = fallbackSlug
	}

	if slices.Contains(reservedSlugs, slug) {
		attempt++
	}

	if attempt > 1 {
		slug += "-" + strconv.Itoa(attempt)
	}

	return slug
}
