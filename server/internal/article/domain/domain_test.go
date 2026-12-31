package domain_test

import (
	"encoding/json"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/quoctann/collections/server/internal/article/domain"
)

func TestSlugify(t *testing.T) {
	for title, want := range map[string]string{
		"Căn gác của ngoại":              "can-gac-cua-ngoai",
		"Đặt tên biến là một nghề":       "dat-ten-bien-la-mot-nghe",
		"  Hàng đợi, nơi lỗi: xếp hàng!": "hang-doi-noi-loi-xep-hang",
		"Git & 2 cỗ máy":                 "git-2-co-may",
		"???":                            "",
	} {
		if got := domain.Slugify(title); got != want {
			t.Errorf("Slugify(%q) = %q, want %q", title, got, want)
		}
	}
}

func TestSlugify_CutsLongTitlesAtAWord(t *testing.T) {
	got := domain.Slugify(strings.Repeat("nghiêng ", 40))
	if len(got) > domain.MaxSlugLength || !strings.HasSuffix(got, "nghieng") {
		t.Errorf("got %q (%d)", got, len(got))
	}
}

func TestCheckSlug_RejectsReservedAndMalformed(t *testing.T) {
	if err := domain.CheckSlug("can-gac-cua-ngoai"); err != nil {
		t.Fatalf("valid slug rejected: %v", err)
	}

	for _, slug := range []string{"", "api", "write", "healthz", "Căn gác", "a--b", "-a", "a/b", strings.Repeat("a", 200)} {
		if err := domain.CheckSlug(slug); !errors.Is(err, domain.ErrInvalidSlug) {
			t.Errorf("CheckSlug(%q) = %v, want ErrInvalidSlug", slug, err)
		}
	}
}

func TestSlugCandidate_AddsSuffixAndAvoidsReservedNames(t *testing.T) {
	if got := domain.SlugCandidate("About", 1); got != "about-2" {
		t.Errorf("reserved title: got %q", got)
	}

	if got := domain.SlugCandidate("Gió chướng", 1); got != "gio-chuong" {
		t.Errorf("first: got %q", got)
	}

	if got := domain.SlugCandidate("Gió chướng", 3); got != "gio-chuong-3" {
		t.Errorf("third: got %q", got)
	}

	if got := domain.SlugCandidate("???", 1); got != "bai-viet" {
		t.Errorf("no letters: got %q", got)
	}
}

func body(t *testing.T, s string) domain.Node {
	t.Helper()

	var n domain.Node
	if err := json.Unmarshal([]byte(s), &n); err != nil {
		t.Fatal(err)
	}

	return n
}

// contract reads the cases that the web app is tested with too.
func contract(t *testing.T, name string, into any) {
	t.Helper()

	data, err := os.ReadFile("../../../../api/contract/" + name)
	if err != nil {
		t.Fatal(err)
	}

	if err := json.Unmarshal(data, into); err != nil {
		t.Fatal(err)
	}
}

type addresses struct{ Allowed, Refused []string }

type articleContract struct {
	ReadingMinutes []struct {
		Name    string
		Minutes int
		Body    domain.Node
	}

	Links, Images addresses
}

func TestReadingMinutes_SameAsTheWebApp(t *testing.T) {
	var c articleContract
	contract(t, "article.json", &c)

	for _, row := range c.ReadingMinutes {
		if got := domain.ReadingMinutes(row.Body); got != row.Minutes {
			t.Errorf("%s: %d, want %d", row.Name, got, row.Minutes)
		}
	}
}

func TestCheckBody_AddressesSameAsTheWebApp(t *testing.T) {
	var c articleContract
	contract(t, "article.json", &c)

	link := func(href string) domain.Node {
		mark := domain.Mark{Type: "link", Attrs: map[string]any{"href": href}}

		return domain.Node{
			Type: "paragraph",
			Content: []domain.Node{{
				Type:  "text",
				Text:  "x",
				Marks: []domain.Mark{mark},
			}},
		}
	}

	figure := func(src string) domain.Node { return domain.Node{Type: "figure", Attrs: map[string]any{"src": src}} }
	check := func(kind string, list addresses, block func(string) domain.Node) {
		for _, address := range list.Allowed {
			if err := domain.CheckBody(domain.Node{Type: "doc", Content: []domain.Node{block(address)}}); err != nil {
				t.Errorf("%s %q: %v", kind, address, err)
			}
		}

		for _, address := range list.Refused {
			if err := domain.CheckBody(
				domain.Node{Type: "doc", Content: []domain.Node{block(address)}},
			); !errors.Is(err, domain.ErrInvalidBody) {
				t.Errorf("%s %q: got %v, want ErrInvalidBody", kind, address, err)
			}
		}
	}

	check("link", c.Links, link)
	check("image", c.Images, figure)
}

func TestCheckSlug_RefusesEveryPageOfTheWebApp(t *testing.T) {
	var routes struct{ Pages []string }
	contract(t, "routes.json", &routes)

	for _, page := range routes.Pages {
		if err := domain.CheckSlug(page); !errors.Is(err, domain.ErrInvalidSlug) {
			t.Errorf("an article could take /%s", page)
		}
	}
}

func TestContent_LinkPreviewPrefersSummaryAndCover(t *testing.T) {
	cover := "bia"

	c := domain.Content{
		Body: body(t, `{"type":"doc","content":[
		{"type":"figure","attrs":{"src":"/media/ab"}},
		{"type":"paragraph","content":[{"type":"text","text":"Mở đầu."}]}]}`),
	}

	if c.Description() != "Mở đầu." || c.PreviewImage() != "/media/ab" {
		t.Errorf("from the body: %q, %q", c.Description(), c.PreviewImage())
	}

	c.Summary, c.CoverMediaID = "Tóm tắt", &cover
	if c.Description() != "Tóm tắt" || c.PreviewImage() != "/media/bia" {
		t.Errorf("chosen: %q, %q", c.Description(), c.PreviewImage())
	}
}

func TestExcerpt_UsesProseAndCutsAtAWord(t *testing.T) {
	doc := body(t, `{"type":"doc","content":[
		{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Mục"}]},
		{"type":"paragraph","content":[{"type":"text","text":"Gác của ngoại"},{"type":"note","attrs":{"text":"ẩn"}},{"type":"text","text":" lên bằng cầu thang."}]}]}`)
	if got := domain.Excerpt(doc, 100); got != "Gác của ngoại lên bằng cầu thang." {
		t.Errorf("got %q", got)
	}

	if got := domain.Excerpt(doc, 15); got != "Gác của ngoại…" {
		t.Errorf("cut: got %q", got)
	}
}

func TestCheckBody_AcceptsEveryBlockTheEditorWrites(t *testing.T) {
	doc := body(t, `{"type":"doc","content":[
	 {"type":"paragraph"},
	 {"type":"paragraph","content":[
	   {"type":"text","text":"đậm","marks":[{"type":"bold"},{"type":"italic"},{"type":"strike"},{"type":"code"}]},
	   {"type":"hardBreak"},
	   {"type":"text","text":"link","marks":[{"type":"link","attrs":{"href":"https://vi.wikipedia.org","target":"_blank","rel":"noopener","class":null}}]},
	   {"type":"note","attrs":{"text":"chú"}}]},
	 {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Mục"}]},
	 {"type":"quote","content":[{"type":"paragraph"},{"type":"quoteSource","content":[{"type":"text","text":"Ngoại"}]}]},
	 {"type":"figure","attrs":{"src":"/media/0af3","alt":"","size":"full","width":1600,"height":900},"content":[{"type":"text","text":"Chú thích"}]},
	 {"type":"horizontalRule"},
	 {"type":"codeBlock","attrs":{"language":"go"},"content":[{"type":"text","text":"x := 1"}]},
	 {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph"}]}]}]}]},
	 {"type":"orderedList","attrs":{"start":3,"type":null},"content":[{"type":"listItem","content":[{"type":"paragraph"}]}]},
	 {"type":"table","content":[{"type":"tableRow","content":[
	   {"type":"tableHeader","attrs":{"colspan":1,"rowspan":1,"colwidth":null},"content":[{"type":"paragraph"}]},
	   {"type":"tableCell","attrs":{"colspan":2,"rowspan":1,"colwidth":[120,80]},"content":[{"type":"paragraph"}]}]}]}]}`)
	if err := domain.CheckBody(doc); err != nil {
		t.Fatal(err)
	}
}

func TestCheckBody_Rejects(t *testing.T) {
	link := func(href string) string {
		return `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"` + href + `"}}]}]}]}`
	}

	figure := func(src string) string {
		return `{"type":"doc","content":[{"type":"figure","attrs":{"src":"` + src + `"}}]}`
	}

	deep := strings.Repeat(
		`{"type":"bulletList","content":[{"type":"listItem","content":[`,
		40,
	) + `{"type":"paragraph"}` + strings.Repeat(
		`]}]}`,
		40,
	)
	for name, s := range map[string]string{
		"root that is not a doc":     `{"type":"paragraph"}`,
		"unknown block":              `{"type":"doc","content":[{"type":"iframe"}]}`,
		"block in the wrong place":   `{"type":"doc","content":[{"type":"listItem"}]}`,
		"unknown attribute":          `{"type":"doc","content":[{"type":"paragraph","attrs":{"style":"color:red"}}]}`,
		"unknown mark":               `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"color"}]}]}]}`,
		"wrong attribute type":       `{"type":"doc","content":[{"type":"heading","attrs":{"level":"2"}}]}`,
		"script link":                link("javascript:alert(1)"),
		"script link, mixed case":    link(" JaVaScRiPt:alert(1)"),
		"protocol-relative link":     link("//evil.example"),
		"backslash link":             link(`/\\evil.example`),
		"image from another site":    figure("https://evil.example/a.png"),
		"image as data":              figure("data:image/svg+xml,x"),
		"image path escaping /media": figure("/media/../api/session"),
		"too deep":                   `{"type":"doc","content":[` + deep + `]}`,
	} {
		if err := domain.CheckBody(body(t, s)); !errors.Is(err, domain.ErrInvalidBody) {
			t.Errorf("%s: got %v, want ErrInvalidBody", name, err)
		}
	}
}

func TestGenre_ValidOnlyForKnownOnes(t *testing.T) {
	if !domain.Genre("dev-blog").Valid() || domain.Genre("poem").Valid() {
		t.Error("genre list is wrong")
	}
}
