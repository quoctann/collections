package domain

import (
	"math"
	"slices"
	"strings"
	"unicode/utf8"
)

const wordsPerMinute = 240

// ReadingMinutes counts Vietnamese syllables, which are separated by spaces.
func ReadingMinutes(doc Node) int {
	words := len(strings.Fields(plainText(doc)))
	return max(1, int(math.Round(float64(words)/wordsPerMinute)))
}

// Excerpt returns the opening paragraphs, cut at a word when longer than limit characters.
func Excerpt(doc Node, limit int) string {
	var parts []string

	for _, block := range doc.Content {
		if block.Type == "paragraph" {
			parts = append(parts, plainText(block))
		}
	}

	text := strings.Join(strings.Fields(strings.Join(parts, " ")), " ")
	if utf8.RuneCountInString(text) <= limit {
		return text
	}

	cut := string([]rune(text)[:limit])
	if i := strings.LastIndexByte(cut, ' '); i > 0 {
		cut = cut[:i]
	}

	return strings.TrimRight(cut, " ,.;:–-") + "…"
}

// FirstImage returns the address of the first figure, or "".
func FirstImage(doc Node) string {
	for _, block := range doc.Content {
		if src, ok := block.Attrs["src"].(string); ok && block.Type == "figure" {
			return src
		}
	}

	return ""
}

func plainText(n Node) string {
	switch n.Type {
	case "text":
		return n.Text
	case "hardBreak":
		return " "
	}

	var b strings.Builder
	for _, child := range n.Content {
		b.WriteString(plainText(child))
	}

	if !slices.Contains(inline, n.Type) {
		b.WriteByte('\n')
	}

	return b.String()
}
