package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"go.uber.org/zap"

	articleapp "github.com/quoctann/collections/server/internal/article/app"
	articletest "github.com/quoctann/collections/server/internal/article/apptest"
	authapp "github.com/quoctann/collections/server/internal/auth/app"
	authtest "github.com/quoctann/collections/server/internal/auth/apptest"
	mediaapp "github.com/quoctann/collections/server/internal/media/app"
	mediatest "github.com/quoctann/collections/server/internal/media/apptest"
)

const (
	siteURL  = "https://quoctan.test"
	password = "một mật khẩu đủ dài"
	index    = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><!--app:head--><title>Quốc Tấn</title><!--/app:head--><script type="module" src="/assets/main-1.js"></script></head><body><div id="root"></div></body></html>`
)

type site struct {
	t       *testing.T
	handler http.Handler
	cookie  *http.Cookie
	ready   error
}

func newSite(t *testing.T) *site {
	t.Helper()
	s := &site{t: t}

	accounts := authtest.NewMemory()

	auth := authapp.NewService(accounts, accounts, time.Now)
	if err := auth.CreateUser(context.Background(), "tan", password); err != nil {
		t.Fatal(err)
	}

	var err error

	s.handler, err = newRouter(siteURL, nil, zap.NewNop(), services{
		articles: articleapp.NewService(articletest.NewMemory()),
		auth:     auth,
		media:    mediaapp.NewService(mediatest.NewRepository(), mediatest.NewStorage()),
		ready:    func(context.Context) error { return s.ready },
		dist: fstest.MapFS{
			"index.html":       {Data: []byte(index)},
			"assets/main-1.js": {Data: []byte("console.log(1)")},
		},
	})
	if err != nil {
		t.Fatal(err)
	}

	return s
}

type response struct {
	*httptest.ResponseRecorder
	t *testing.T
}

func (s *site) send(r *http.Request) response {
	s.t.Helper()

	if s.cookie != nil {
		r.AddCookie(s.cookie)
	}

	w := httptest.NewRecorder()
	s.handler.ServeHTTP(w, r)
	checkContract(s.t, r, w)

	return response{w, s.t}
}

func (s *site) get(path string) response {
	return s.send(httptest.NewRequest(http.MethodGet, path, nil))
}

func (s *site) call(method, path string, body any) response {
	s.t.Helper()

	data, err := json.Marshal(body)
	if err != nil {
		s.t.Fatal(err)
	}

	r := httptest.NewRequest(method, path, bytes.NewReader(data))
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Origin", siteURL)

	return s.send(r)
}

func (s *site) signIn() *site {
	s.t.Helper()
	w := s.call(http.MethodPost, "/api/session", map[string]string{"username": "tan", "password": password}).
		want(http.StatusOK)
	s.cookie = w.Result().Cookies()[0]

	return s
}

func (w response) want(status int) response {
	w.t.Helper()

	if w.Code != status {
		w.t.Fatalf("status = %d, want %d; body: %s", w.Code, status, w.Body)
	}

	return w
}

func (w response) wantError(status int, code string) {
	w.t.Helper()
	w.want(status)

	if got := w.json()["code"]; got != code {
		w.t.Errorf("code = %v, want %s", got, code)
	}
}

func (w response) json() map[string]any {
	w.t.Helper()

	var v map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &v); err != nil {
		w.t.Fatalf("not a JSON object: %s", w.Body)
	}

	return v
}

type object = map[string]any

func paragraph(text string) object {
	return object{
		"type":    "doc",
		"content": []object{{"type": "paragraph", "content": []object{{"type": "text", "text": text}}}},
	}
}

// article creates and saves a draft, and returns its id and the time to send back.
func (s *site) article(title string, change object) (id, updatedAt string) {
	s.t.Helper()
	created := s.call(http.MethodPost, "/api/admin/articles", nil).want(http.StatusCreated).json()
	id = created["id"].(string)

	draft := object{
		"title":     title,
		"genre":     "essay",
		"featured":  false,
		"summary":   "",
		"body":      paragraph("Gác của ngoại lên bằng cầu thang gỗ."),
		"updatedAt": created["draft"].(object)["updatedAt"],
	}

	for k, v := range change {
		draft[k] = v
	}

	saved := s.call(http.MethodPut, "/api/admin/articles/"+id+"/draft", draft).want(http.StatusOK).json()

	return id, saved["draft"].(object)["updatedAt"].(string)
}

func (s *site) publish(title string, change object) (id, updatedAt string) {
	s.t.Helper()
	id, updatedAt = s.article(title, change)
	s.call(http.MethodPost, "/api/admin/articles/"+id+"/publish", object{"updatedAt": updatedAt}).want(http.StatusOK)

	return id, updatedAt
}

func TestSession_CookieIsProtected(t *testing.T) {
	s := newSite(t)
	s.get("/api/session").wantError(http.StatusUnauthorized, "unauthorized")
	s.call(http.MethodPost, "/api/session", object{"username": "tan", "password": "sai"}).
		wantError(http.StatusUnauthorized, "invalid_credentials")
	s.signIn()

	if c := s.cookie; !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode || c.Path != "/" {
		t.Errorf("cookie = %+v", c)
	}

	if got := s.get("/api/session").want(http.StatusOK).json()["username"]; got != "tan" {
		t.Errorf("username = %v", got)
	}

	s.call(http.MethodDelete, "/api/session", nil).want(http.StatusNoContent)
	s.get("/api/session").wantError(http.StatusUnauthorized, "unauthorized")
}

func TestSession_BlocksGuessing(t *testing.T) {
	s := newSite(t)
	for range authapp.MaxFailures {
		s.call(http.MethodPost, "/api/session", object{"username": "tan", "password": "sai"}).
			want(http.StatusUnauthorized)
	}

	s.call(http.MethodPost, "/api/session", object{"username": "tan", "password": password}).
		wantError(http.StatusTooManyRequests, "too_many_attempts")
}

func TestAdmin_NeedsSignIn(t *testing.T) {
	s := newSite(t)

	const id = "/api/admin/articles/019b0000-0000-7000-8000-000000000000"
	for _, r := range [][2]string{
		{"GET", "/api/admin/articles"}, {"POST", "/api/admin/articles"}, {"GET", id}, {"PUT", id + "/draft"},
		{"POST", id + "/publish"}, {"PUT", id + "/visibility"}, {"POST", "/api/admin/media"},
	} {
		s.call(r[0], r[1], object{}).wantError(http.StatusUnauthorized, "unauthorized")
	}
}

func TestChanges_NeedTheSiteOrigin(t *testing.T) {
	s := newSite(t).signIn()

	for _, origin := range []string{"", "https://evil.example", siteURL + ".evil.example", "null"} {
		r := httptest.NewRequest(http.MethodPost, "/api/admin/articles", nil)
		if origin != "" {
			r.Header.Set("Origin", origin)
		}

		s.send(r).wantError(http.StatusForbidden, "forbidden_origin")
	}
}

func TestWriting_FromDraftToShelf(t *testing.T) {
	s := newSite(t).signIn()

	id, updatedAt := s.article("Căn gác của ngoại", object{"featured": true})
	if got := s.get("/api/articles").want(http.StatusOK).Body.String(); strings.TrimSpace(got) != "[]" {
		t.Errorf("shelf before publishing: %s", got)
	}

	s.get("/api/articles/can-gac-cua-ngoai").wantError(http.StatusNotFound, "not_found")

	published := s.call(http.MethodPost, "/api/admin/articles/"+id+"/publish", object{"updatedAt": updatedAt}).
		want(http.StatusOK).
		json()
	if published["slug"] != "can-gac-cua-ngoai" || published["status"] != "published" ||
		published["hasUnpublishedChanges"] != false {
		t.Errorf("published = %v", published)
	}

	var shelf []object
	if err := json.Unmarshal(s.get("/api/articles").Body.Bytes(), &shelf); err != nil || len(shelf) != 1 {
		t.Fatalf("shelf = %v, %v", shelf, err)
	}

	if b := shelf[0]; b["slug"] != "can-gac-cua-ngoai" || b["featured"] != true || b["date"] != "2026-12-29" ||
		b["minutes"] != 1.0 {
		t.Errorf("shelf item = %v", b)
	}

	if a := s.get("/api/articles/can-gac-cua-ngoai").
		want(http.StatusOK).
		json(); a["body"].(object)["type"] != "doc" ||
		a["title"] != "Căn gác của ngoại" {
		t.Errorf("article = %v", a)
	}

	hidden := s.call(http.MethodPut, "/api/admin/articles/"+id+"/visibility", object{"visible": false}).
		want(http.StatusOK).
		json()
	if hidden["status"] != "hidden" {
		t.Errorf("hidden = %v", hidden)
	}

	s.get("/api/articles/can-gac-cua-ngoai").wantError(http.StatusNotFound, "not_found")
}

func TestWriting_ReportsProblems(t *testing.T) {
	s := newSite(t).signIn()
	id, updatedAt := s.article("", nil)
	path := "/api/admin/articles/" + id
	draft := func(change object) object {
		d := object{
			"title":     "x",
			"genre":     "essay",
			"featured":  false,
			"summary":   "",
			"body":      paragraph("x"),
			"updatedAt": updatedAt,
		}

		for k, v := range change {
			d[k] = v
		}

		return d
	}

	s.call(http.MethodPost, path+"/publish", object{"updatedAt": updatedAt}).
		wantError(http.StatusUnprocessableEntity, "title_required")
	s.call(http.MethodPost, path+"/publish", object{"updatedAt": "2020-01-01T00:00:00Z"}).
		want(http.StatusUnprocessableEntity)
	s.call(http.MethodPut, path+"/visibility", object{"visible": true}).wantError(http.StatusConflict, "not_published")
	s.call(http.MethodPut, path+"/draft", draft(object{"updatedAt": "2020-01-01T00:00:00Z"})).
		wantError(http.StatusConflict, "draft_conflict")
	s.call(http.MethodPut, path+"/draft", draft(object{"genre": "poem"})).
		wantError(http.StatusBadRequest, "invalid_request")
	s.call(http.MethodPut, path+"/draft", draft(object{"title": strings.Repeat("a", 301)})).
		wantError(http.StatusBadRequest, "invalid_request")
	s.call(http.MethodPut, path+"/draft", draft(object{"body": object{"type": "doc", "content": []object{{"type": "iframe"}}}})).
		wantError(http.StatusBadRequest, "invalid_body")
	s.call(http.MethodPut, path+"/draft", "không phải object").wantError(http.StatusBadRequest, "invalid_request")
	s.call(http.MethodPut, path+"/draft", draft(object{"summary": strings.Repeat("a", 5<<20)})).
		want(http.StatusRequestEntityTooLarge)
	s.get("/api/admin/articles/khong-phai-id").wantError(http.StatusNotFound, "not_found")

	saved := s.call(http.MethodPut, path+"/draft", draft(nil)).want(http.StatusOK).json()
	s.call(http.MethodPost, path+"/publish", object{"slug": "api", "updatedAt": saved["draft"].(object)["updatedAt"]}).
		wantError(http.StatusUnprocessableEntity, "invalid_slug")
}

func TestMedia_UploadThenServe(t *testing.T) {
	s := newSite(t).signIn()

	var picture bytes.Buffer
	if err := png.Encode(&picture, image.NewGray(image.Rect(0, 0, 4, 3))); err != nil {
		t.Fatal(err)
	}

	upload := func(data []byte) response {
		var b bytes.Buffer

		form := multipart.NewWriter(&b)
		part, _ := form.CreateFormFile("file", "a.png")
		_, _ = part.Write(data)
		_ = form.Close()
		r := httptest.NewRequest(http.MethodPost, "/api/admin/media", &b)
		r.Header.Set("Content-Type", form.FormDataContentType())
		r.Header.Set("Origin", siteURL)

		return s.send(r)
	}

	m := upload(picture.Bytes()).want(http.StatusCreated).json()
	if m["width"] != 4.0 || m["height"] != 3.0 || m["url"] != "/media/"+m["id"].(string) {
		t.Fatalf("media = %v", m)
	}

	s.cookie = nil // readers are not signed in

	w := s.get(m["url"].(string)).want(http.StatusOK)
	if !bytes.Equal(w.Body.Bytes(), picture.Bytes()) || w.Header().Get("Content-Type") != "image/png" ||
		!strings.Contains(
			w.Header().Get("Cache-Control"),
			"immutable",
		) || w.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Errorf("headers = %v", w.Header())
	}

	r := httptest.NewRequest(http.MethodGet, m["url"].(string), nil)
	r.Header.Set("Range", "bytes=0-3")

	if w := s.send(r).want(http.StatusPartialContent); w.Body.Len() != 4 {
		t.Errorf("range returned %d bytes", w.Body.Len())
	}

	if w := s.get("/media/khong-co").want(http.StatusNotFound); strings.Contains(w.Body.String(), "<html") {
		t.Error("missing media returned the page")
	}

	s.signIn()
	upload([]byte("<svg></svg>")).wantError(http.StatusUnsupportedMediaType, "unsupported_media")
	upload(make([]byte, mediaapp.MaxImageSize+1)).wantError(http.StatusRequestEntityTooLarge, "file_too_large")
	upload(make([]byte, mediaapp.MaxImageSize*2)).wantError(http.StatusRequestEntityTooLarge, "file_too_large")
}

func TestPage_ArticleCarriesPreviewAndData(t *testing.T) {
	s := newSite(t).signIn()

	const nasty = `</script><script>alert("1")</script> & 'nháy'`
	s.publish(nasty, object{"body": object{"type": "doc", "content": []object{
		{"type": "figure", "attrs": object{"src": "/media/ab12", "alt": ""}},
		{"type": "paragraph", "content": []object{{"type": "text", "text": "Mở đầu <b>bài</b>"}}},
	}}})
	w := s.get("/script-script-alert-1-script-nhay").want(http.StatusOK)

	page := w.Body.String()
	for _, want := range []string{
		`<meta property="og:type" content="article">`,
		`<meta property="og:image" content="` + siteURL + `/media/ab12">`,
		`<link rel="canonical" href="` + siteURL + `/script-script-alert-1-script-nhay">`,
		`content="Mở đầu &lt;b&gt;bài&lt;/b&gt;"`,
		`<script type="application/json" id="initial-data">{"article":`,
		`src="/assets/main-1.js"`,
	} {
		if !strings.Contains(page, want) {
			t.Errorf("page lacks %s", want)
		}
	}

	if strings.Contains(page, "<script>alert") || strings.Contains(page, "<title>Quốc Tấn</title>") {
		t.Errorf("title was not replaced or not escaped:\n%s", page)
	}

	data := page[strings.Index(page, `id="initial-data">`)+len(`id="initial-data">`):]

	var initial struct{ Article object }
	if err := json.Unmarshal(
		[]byte(data[:strings.Index(data, "</script>")]),
		&initial,
	); err != nil ||
		initial.Article["title"] != nasty {
		t.Errorf("initial data: %v, %v", initial, err)
	}

	if got := w.Header().Get("Cache-Control"); got != "no-cache" {
		t.Errorf("Cache-Control = %q", got)
	}

	if csp := w.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'self'") {
		t.Errorf("CSP = %q", csp)
	}
}

func TestPage_OldSlugRedirects(t *testing.T) {
	s := newSite(t).signIn()
	id, updatedAt := s.publish("Gió chướng", nil)
	s.call(http.MethodPost, "/api/admin/articles/"+id+"/publish", object{"slug": "mua-gio", "updatedAt": updatedAt}).
		want(http.StatusOK)

	if got := s.get("/gio-chuong?a=1").want(http.StatusMovedPermanently).Header().Get("Location"); got != "/mua-gio" {
		t.Errorf("Location = %q", got)
	}

	if got := s.get("/api/articles/gio-chuong").want(http.StatusOK).json()["slug"]; got != "mua-gio" {
		t.Errorf("api slug = %v", got)
	}
}

func TestPage_DoesNotLeakDraftsOrHiddenArticles(t *testing.T) {
	s := newSite(t).signIn()
	s.article("Bí mật", nil)
	id, _ := s.publish("Đã giấu", nil)
	s.call(http.MethodPut, "/api/admin/articles/"+id+"/visibility", object{"visible": false}).want(http.StatusOK)

	for _, path := range []string{"/bi-mat", "/da-giau", "/khong-co-bai-nay", "/a/b/c"} {
		page := s.get(path).want(http.StatusNotFound).Body.String()
		if !strings.Contains(page, `id="root"`) || strings.Contains(page, "Bí mật") ||
			strings.Contains(page, "Đã giấu") {
			t.Errorf("%s: %s", path, page)
		}
	}
}

func TestPage_AppRoutesAndFiles(t *testing.T) {
	s := newSite(t)

	data, err := os.ReadFile("../../../api/contract/routes.json")
	if err != nil {
		t.Fatal(err)
	}

	var routes struct{ Pages []string }
	if err := json.Unmarshal(data, &routes); err != nil || len(routes.Pages) == 0 {
		t.Fatalf("routes = %v, %v", routes, err)
	}

	paths := []string{"/", "/write/019b0000-0000-7000-8000-000000000000"}
	for _, page := range routes.Pages {
		paths = append(paths, "/"+page)
	}

	for _, path := range paths {
		if page := s.get(path).want(http.StatusOK).Body.String(); !strings.Contains(page, "<title>Quốc Tấn</title>") {
			t.Errorf("%s: %s", path, page)
		}
	}

	if got := s.get("/assets/main-1.js").
		want(http.StatusOK).
		Header().
		Get("Cache-Control"); !strings.Contains(
		got,
		"immutable",
	) {
		t.Errorf("Cache-Control = %q", got)
	}

	for _, path := range []string{"/assets/cu.js", "/assets/", "/assets"} {
		if page := s.get(path).want(http.StatusNotFound).Body.String(); strings.Contains(page, "<html") {
			t.Errorf("%s returned the page", path)
		}
	}

	s.get("/api/khong-co").wantError(http.StatusNotFound, "not_found")
	s.call(http.MethodPost, "/bai-nao-do", nil).want(http.StatusNotFound)
}

func TestHealth(t *testing.T) {
	s := newSite(t)
	s.get("/healthz").want(http.StatusOK)
	s.get("/readyz").want(http.StatusOK)
	s.ready = errors.New("postgres is down")
	s.get("/healthz").want(http.StatusOK)

	if body, _ := io.ReadAll(s.get("/readyz").want(http.StatusServiceUnavailable).Body); strings.Contains(
		string(body),
		"postgres is down",
	) {
		t.Error("readyz reveals the internal error")
	}
}
