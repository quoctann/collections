package domain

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

// EmptyBody is the body of an article nobody has written yet.
func EmptyBody() Node {
	return Node{
		Type:    "doc",
		Content: []Node{{Type: "paragraph"}},
	}
}
