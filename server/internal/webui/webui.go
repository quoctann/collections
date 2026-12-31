// Package webui serves the React app. It is the only package that knows about the web build.
// Article pages carry a title, a link preview and the article itself inside the HTML.
package webui

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io/fs"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/quoctann/collections/server/internal/platform/api"
	"github.com/quoctann/collections/server/internal/platform/httpserver"
)

const (
	siteName  = "Quốc Tấn"
	headStart = "<!--app:head-->"
	headEnd   = "<!--/app:head-->"
)

var ErrNotFound = errors.New("page not found")

// Page is what an article page needs before the browser runs any script.
type Page struct {
	// Slug is the current one, which may differ from the one asked for.
	Slug        string
	Title       string
	Description string
	// ImagePath starts with "/", or is empty.
	ImagePath   string
	PublishedAt time.Time
	// InitialData is what the app reads instead of calling the API.
	InitialData any
}

// Pages finds a public article, or returns ErrNotFound.
type Pages interface {
	Find(ctx context.Context, slug string) (Page, error)
}

type UI struct {
	pages     Pages
	files     fs.FS
	publicURL string
	before    string
	head      string
	after     string
}

// New accepts an empty dist: the API still runs before the web app has been built.
func New(dist fs.FS, publicURL string, pages Pages) (*UI, error) {
	ui := &UI{
		pages:     pages,
		files:     dist,
		publicURL: publicURL,
	}

	index, err := fs.ReadFile(dist, "index.html")
	if errors.Is(err, fs.ErrNotExist) {
		return ui, nil
	}

	if err != nil {
		return nil, fmt.Errorf("read index.html: %w", err)
	}

	before, rest, found := strings.Cut(string(index), headStart)

	head, after, closed := strings.Cut(rest, headEnd)
	if !found || !closed {
		return nil, fmt.Errorf("index.html must contain %s and %s", headStart, headEnd)
	}

	ui.before, ui.head, ui.after = before, head, after

	return ui, nil
}

// Handle answers every request that no API route took.
func (ui *UI) Handle(c *gin.Context) {
	path := c.Request.URL.Path

	isRead := c.Request.Method == http.MethodGet || c.Request.Method == http.MethodHead
	switch {
	case path == "/api" || strings.HasPrefix(path, "/api/"), !isRead:
		httpserver.Fail(c, http.StatusNotFound, api.NotFound, "no such address")
	case path == "/assets" || strings.HasPrefix(path, "/assets/"):
		ui.asset(c, strings.TrimPrefix(path, "/"))
	case path == "/media" || strings.HasPrefix(path, "/media/"):
		c.String(http.StatusNotFound, "Không tìm thấy")
	case path == "/" || path == "/about":
		ui.page(c, http.StatusOK, ui.head)
	case path == "/login" || path == "/write" || isDraftPath(path):
		c.Header("X-Robots-Tag", "noindex")
		ui.page(c, http.StatusOK, ui.head)
	default:
		ui.article(c, strings.TrimPrefix(path, "/"))
	}
}

func isDraftPath(path string) bool {
	id, found := strings.CutPrefix(path, "/write/")
	return found && id != "" && !strings.Contains(id, "/")
}

func (ui *UI) asset(c *gin.Context, name string) {
	if info, err := fs.Stat(ui.files, name); err != nil || info.IsDir() {
		c.String(http.StatusNotFound, "Không tìm thấy")
		return
	}

	// Vite puts a hash of the content in the name
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeFileFS(c.Writer, c.Request, ui.files, name)
}

func (ui *UI) article(c *gin.Context, slug string) {
	page, err := ui.pages.Find(c.Request.Context(), strings.TrimSuffix(slug, "/"))
	switch {
	case errors.Is(err, ErrNotFound):
		ui.page(c, http.StatusNotFound, ui.head)
		return
	case err != nil:
		// Still show the app: it can tell the reader what happened and try again
		_ = c.Error(err)
		ui.page(c, http.StatusInternalServerError, ui.head)

		return
	case page.Slug != slug:
		c.Header("Cache-Control", "no-cache")
		c.Redirect(http.StatusMovedPermanently, "/"+page.Slug)

		return
	}

	head, err := ui.articleHead(page)
	if err != nil {
		httpserver.Internal(c, err)
		return
	}

	ui.page(c, http.StatusOK, head)
}

func (ui *UI) articleHead(page Page) (string, error) {
	// encoding/json writes <, > and & as \u003c and so on, so the data cannot close the script tag
	data, err := json.Marshal(page.InitialData)
	if err != nil {
		return "", fmt.Errorf("encode initial data: %w", err)
	}

	address := ui.publicURL + "/" + page.Slug

	var b strings.Builder

	write := func(format string, values ...string) {
		escaped := make([]any, len(values))
		for i, v := range values {
			escaped[i] = html.EscapeString(v)
		}

		fmt.Fprintf(&b, format+"\n", escaped...)
	}

	write(`<title>%s · %s</title>`, page.Title, siteName)
	write(`<meta name="description" content="%s">`, page.Description)
	write(`<link rel="canonical" href="%s">`, address)
	write(`<meta property="og:type" content="article">`)
	write(`<meta property="og:site_name" content="%s">`, siteName)
	write(`<meta property="og:locale" content="vi_VN">`)
	write(`<meta property="og:title" content="%s">`, page.Title)
	write(`<meta property="og:description" content="%s">`, page.Description)
	write(`<meta property="og:url" content="%s">`, address)
	write(`<meta property="article:published_time" content="%s">`, page.PublishedAt.UTC().Format(time.RFC3339))

	card := "summary"

	if page.ImagePath != "" {
		write(`<meta property="og:image" content="%s">`, ui.publicURL+page.ImagePath)

		card = "summary_large_image"
	}

	write(`<meta name="twitter:card" content="%s">`, card)
	b.WriteString(`<script type="application/json" id="initial-data">`)
	b.Write(data)
	b.WriteString("</script>")

	return b.String(), nil
}

func (ui *UI) page(c *gin.Context, status int, head string) {
	if ui.before == "" {
		c.String(
			http.StatusServiceUnavailable,
			"Chưa có bản build của web. Chạy `make build`, hoặc `make dev` rồi mở cổng 5173.",
		)

		return
	}

	// Always ask the server again: the page names the scripts of the current version
	c.Header("Cache-Control", "no-cache")
	c.Data(status, "text/html; charset=utf-8", []byte(ui.before+head+ui.after))
}
