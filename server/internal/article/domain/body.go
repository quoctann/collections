package domain

import (
	"fmt"
	"math"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Node is the block tree written by the Tiptap editor: what each block is, never how it looks.
type Node struct {
	Type    string         `json:"type"`
	Attrs   map[string]any `json:"attrs,omitempty"`
	Content []Node         `json:"content,omitempty"`
	Text    string         `json:"text,omitempty"`
	Marks   []Mark         `json:"marks,omitempty"`
}

type Mark struct {
	Type  string         `json:"type"`
	Attrs map[string]any `json:"attrs,omitempty"`
}

const (
	wordsPerMinute = 240
	maxDepth       = 32
)

// EmptyBody is the body of an article nobody has written yet.
func EmptyBody() Node {
	return Node{
		Type:    "doc",
		Content: []Node{{Type: "paragraph"}},
	}
}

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

	if !inlineTypes[n.Type] {
		b.WriteByte('\n')
	}

	return b.String()
}

type attrCheck func(any) bool

type nodeRule struct {
	children []string
	attrs    map[string]attrCheck
}

var (
	inlineTypes = map[string]bool{"text": true, "hardBreak": true, "note": true}
	inline      = []string{"text", "hardBreak", "note"}
	blocks      = []string{
		"paragraph",
		"heading",
		"quote",
		"figure",
		"horizontalRule",
		"codeBlock",
		"bulletList",
		"orderedList",
		"table",
	}

	cellAttrs = map[string]attrCheck{
		"colspan":  isPositive,
		"rowspan":  isPositive,
		"colwidth": isWidths,
		"align":    isText,
	}

	nodeRules = map[string]nodeRule{
		"doc":       {children: blocks},
		"paragraph": {children: inline},
		"heading": {
			children: inline,
			attrs:    map[string]attrCheck{"level": isPositive},
		},
		"quote":       {children: []string{"paragraph", "quoteSource"}},
		"quoteSource": {children: []string{"text"}},
		"figure": {
			children: inline,
			attrs: map[string]attrCheck{
				"src":    isMedia,
				"alt":    isText,
				"size":   isFigureSize,
				"width":  isPositive,
				"height": isPositive,
			},
		},
		"horizontalRule": {},
		"codeBlock": {
			children: []string{"text"},
			attrs:    map[string]attrCheck{"language": isText},
		},
		"bulletList": {children: []string{"listItem"}},
		"orderedList": {
			children: []string{"listItem"},
			attrs:    map[string]attrCheck{"start": isNumber, "type": isText},
		},
		"listItem": {children: blocks},
		"table":    {children: []string{"tableRow"}},
		"tableRow": {children: []string{"tableHeader", "tableCell"}},
		"tableHeader": {
			children: blocks,
			attrs:    cellAttrs,
		},
		"tableCell": {
			children: blocks,
			attrs:    cellAttrs,
		},
		"text":      {},
		"hardBreak": {},
		"note":      {attrs: map[string]attrCheck{"text": isText}},
	}

	markRules = map[string]map[string]attrCheck{
		"bold": nil, "italic": nil, "strike": nil, "code": nil,
		"link": {"href": isLink, "target": isText, "rel": isText, "class": isText, "title": isText},
	}

	mediaPath   = regexp.MustCompile(`^` + MediaPath + `[A-Za-z0-9_-]+$`)
	linkPattern = regexp.MustCompile(`^(?i:https?://|mailto:|/|#)`)
)

// CheckBody only lets through the blocks, attributes and addresses that the site knows how to show.
func CheckBody(doc Node) error {
	if doc.Type != "doc" {
		return fmt.Errorf("%w: root must be doc", ErrInvalidBody)
	}

	return checkNode(doc, 0)
}

func checkNode(n Node, depth int) error {
	rule, known := nodeRules[n.Type]
	if !known {
		return fmt.Errorf("%w: unknown block %q", ErrInvalidBody, n.Type)
	}

	if depth > maxDepth {
		return fmt.Errorf("%w: nested too deep", ErrInvalidBody)
	}

	if n.Text != "" && n.Type != "text" {
		return fmt.Errorf("%w: %s cannot hold text", ErrInvalidBody, n.Type)
	}

	if err := checkAttrs(n.Type, n.Attrs, rule.attrs); err != nil {
		return err
	}

	for _, mark := range n.Marks {
		attrs, ok := markRules[mark.Type]
		if !ok {
			return fmt.Errorf("%w: unknown mark %q", ErrInvalidBody, mark.Type)
		}

		if err := checkAttrs(mark.Type, mark.Attrs, attrs); err != nil {
			return err
		}
	}

	for _, child := range n.Content {
		if _, known := nodeRules[child.Type]; known && !slices.Contains(rule.children, child.Type) {
			return fmt.Errorf("%w: %s cannot be inside %s", ErrInvalidBody, child.Type, n.Type)
		}

		if err := checkNode(child, depth+1); err != nil {
			return err
		}
	}

	return nil
}

func checkAttrs(owner string, attrs map[string]any, rules map[string]attrCheck) error {
	for name, value := range attrs {
		check, known := rules[name]
		if !known {
			return fmt.Errorf("%w: unknown attribute %s.%s", ErrInvalidBody, owner, name)
		}

		// The editor writes null for attributes that are not set
		if value != nil && !check(value) {
			return fmt.Errorf("%w: bad value for %s.%s", ErrInvalidBody, owner, name)
		}
	}

	return nil
}

func isText(v any) bool   { _, ok := v.(string); return ok }
func isNumber(v any) bool { _, ok := v.(float64); return ok }
func isPositive(v any) bool {
	n, ok := v.(float64)

	return ok && n >= 1
}

func isWidths(v any) bool {
	list, ok := v.([]any)
	return ok && !slices.ContainsFunc(list, func(w any) bool { return !isNumber(w) })
}

func isFigureSize(v any) bool { return v == "column" || v == "full" || v == "side" }

func isMedia(v any) bool {
	s, ok := v.(string)
	return ok && mediaPath.MatchString(s)
}

func isLink(v any) bool {
	s, ok := v.(string)
	// Browsers drop control characters and read "\" as "/", which would hide another address
	if !ok || strings.HasPrefix(s, "//") ||
		strings.ContainsFunc(s, func(r rune) bool { return r == '\\' || unicode.IsControl(r) }) {
		return false
	}

	return linkPattern.MatchString(s)
}
