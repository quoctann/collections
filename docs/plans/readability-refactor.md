# Plan: dùng hạ tầng chung và làm code dễ đọc hơn

- **Trạng thái:** đã xong cả 6 giai đoạn
- **Lập ngày:** 01/01/2027, trên commit `cd521ba` của `feat/prototype`
- **Độ lớn:** lớn, gồm 6 giai đoạn, mỗi giai đoạn merge riêng được

## Mục tiêu

1. Các lệnh `make` và test chỉ **nối vào hạ tầng có sẵn qua env**. Repo không tự dựng Postgres hay S3.
2. Dễ tìm đúng chỗ cần sửa, mỗi file một việc, ít phụ thuộc ngầm.
3. Hai phía Go và web không thể lệch nhau mà test vẫn xanh.

**Giữ nguyên:** cấu trúc chia theo feature, hợp đồng API, schema database, giao diện. Thay đổi người dùng thấy được
chỉ có câu báo lỗi ở kệ sách (task 3.4).

**Không mượn từ vehicle-care:** chia theo tầng, một `Server` giữ mọi handler, tiền tố `I` cho interface, JSON tag trong
domain, i18n, và cách `writeError` bỏ mất lỗi gốc.

## Thứ tự

```text
0 Hạ tầng ──→ 1 Lưới an toàn ──┬─→ 2 Go ─────────────────┬─→ 5 Tài liệu
                               └─→ 3 shared/ ─→ 4 editor ─┘
```

Giai đoạn 0 đi trước vì hiện không chạy được test Postgres mà không vi phạm quy tắc hạ tầng chung. Giai đoạn 1 thêm test
trước khi dời code. Giai đoạn 2 và 3 độc lập với nhau.

## Quyết định đã chốt

| Việc | Chọn | Lý do |
|---|---|---|
| S3 khi phát triển | Container dùng chung `local-rustfs`, không dùng RustFS của homelab | Chạy được khi không có mạng, không chạm dữ liệu thật. Hạ tầng khi deploy cấu hình sau |
| Cấu hình Postgres | Từng biến `DATABASE_*`, code ghép lại, giống content-hub | Ít sai khi điền, mật khẩu có ký tự đặc biệt vẫn đúng |
| Hạ tầng của repo | Không có. `make` và test chỉ nối vào dịch vụ đang chạy | Theo quy tắc hạ tầng chung của workspace |

---

## Giai đoạn 0: nối vào hạ tầng chung

### 0.1. Cấu hình tách từng field

`DATABASE_HOST`, `PORT`, `USER`, `PASSWORD`, `NAME`, `SSL_MODE`, `MAX_CONNS` thay cho `DATABASE_URL`.
`config.Database.URL()` ghép lại và escape mật khẩu; `postgres.Open` nhận cả struct. Chỉ mật khẩu là bắt buộc, phần còn lại có
mặc định cho máy dev.

### 0.2. Bỏ hạ tầng riêng của repo

- Xóa `compose.yaml`, `make up`, `make down`. `make dev` chỉ còn migrate rồi chạy app.
- `make migration` chạy `server/cmd/migration`: tạo database trống tạm thời, gọi Atlas CLI, rồi xóa database đó.
- Địa chỉ truyền cho Atlas qua env và đọc bằng `getenv` trong `server/atlas.hcl`, nên mật khẩu không nằm trong tham số lệnh.

### 0.3. Test Postgres không dùng Testcontainers

`postgrestest.New(t)` giữ nguyên cách gọi. Mỗi test tạo `collections_test_<hex>` trên Postgres có sẵn, chạy migration, và xóa
đúng database đó khi xong, kể cả khi fail. Thiếu cấu hình thì fail kèm hướng dẫn.

### 0.4. Test S3 không dùng Testcontainers

Dùng `S3_*` trong `server/.env`, mỗi lượt một bucket riêng rồi xóa. Giữ `EnsureBucket` và `S3_CREATE_BUCKET`, vì
`local-rustfs` ban đầu chưa có bucket; khi deploy thì để tắt.

### 0.5. Tài liệu đi cùng

`README.md`, `docs/architecture.md`, và một dòng cho `local-rustfs` trong `AGENTS.md` của workspace.

**Xong giai đoạn 0 khi:**

- [x] `grep -rniE 'testcontainers|docker compose' Makefile server README.md docs/architecture.md` không ra kết quả.
- [x] `make migrate`, `make test`, `make dev` chạy được với `local-pg`.
- [x] Sau `make test`, không còn database `collections_test_*`, và `docker ps -a` không có container mới.

---

## Giai đoạn 1: lưới an toàn

Viết test trước khi dời code. Test mới có thể lộ ra chỗ lệch sẵn có; khi đó sửa chỗ lệch trong commit riêng.

### 1.1. Response phải khớp OpenAPI

**Sửa:** `server/cmd/app/router_test.go:76`, `server/go.mod`
**Theo mẫu:** `server/internal/adapters/httpapi/openapi_test.go` của vehicle-care

- Trong `site.send`, đối chiếu status và body của mọi request `/api/*` với `api/openapi.yaml` bằng `kin-openapi`.
  Thư viện này đã có trong `go.mod` dưới dạng gián tiếp. Đường dẫn cố ý không tồn tại thì bỏ qua.
- Thêm một test so danh sách route `/api` của Gin với danh sách trong `openapi.yaml`, theo cả hai chiều.

**Kiểm tra:** đổi thử tên một trường trong `openapi.yaml` thì test phải đỏ. Hoàn lại sau khi thử.

### 1.2. Một bộ khối bài viết cho cả Go và web

**Sửa:** `api/contract/article.json`, `web/src/shared/test/contract.ts`,
`server/internal/article/domain/domain_test.go`, `web/src/features/editor/extensions.test.ts`
**Theo mẫu:** `testdata/sync-payload-cases.json` của vehicle-care

Danh sách khối hợp lệ đang nằm ở cả `nodeRules` (Go) và `STORED` (web). Test Go dùng một bản JSON chép tay về "những gì
trình soạn viết ra", nên không biết khi trình soạn đổi.

- Thêm mục `blocks` vào `article.json`: mỗi case có `name` và `body`, đúng dạng web gửi lên.
- Go: `CheckBody` phải nhận mọi case.
- Web: nạp case vào trình soạn thật rồi qua `toStoredDoc`, kết quả phải giống case.
- Web: mọi loại node và mark trong schema của trình soạn phải xuất hiện ở ít nhất một case. Thêm khối mới mà quên case
  thì test đỏ.
- Giữ trong test Go các case bị từ chối và các thuộc tính thừa mà server vẫn chấp nhận.

**Xong giai đoạn 1 khi:**

- [x] Đổi trường hoặc enum trong OpenAPI, đổi đường dẫn ở server, bỏ một luật khối ở Go, thêm thuộc tính hoặc kiểu chữ ở
      trình soạn: mỗi thay đổi đều làm test đỏ.

---

## Giai đoạn 2: Go dễ lần theo hơn

Chỉ dời và đổi tên, không đổi hành vi. Mỗi task một commit.

### 2.1. Tên package ngắn, alias ở nơi nối feature

Đã thử đổi `article/app` thành `article/articleapp` rồi bỏ, vì lặp lại tên đã có trong đường dẫn. Cách chốt:

- Giữ `app`, `adapter/http`, `adapter/postgres`; bản giả cho test đều tên `apptest`, thay cho `authtest` và `mediatest`.
- `cmd/app` import bằng alias `<feature><tầng>`, ví dụ `articleapp`, `authpg`. Linter `importas` kiểm tra tên.

### 2.2. Port nằm riêng và nhỏ hơn

- Chuyển interface và lỗi đi kèm của mỗi feature sang `port.go`.
- Tách `Repository` của `auth` thành `UserStore` (`FindUser`, `CreateUser`, `SetPassword`) và `SessionStore`
  (`CreateSession`, `FindSession`, `DeleteSession`).
- `SetPassword` vẫn xóa session trong cùng transaction nên ở `UserStore`. Adapter Postgres vẫn là một struct thỏa cả hai.
- Không tách `Repository` của `article`: 8 hàm cùng xoay quanh một bài viết.

### 2.3. `cmd/app` chia theo bước

- `serve.go:50`: tách `openStores` (pool, S3, hàm đóng) và `newServer` khỏi `serve`, theo `openDatasources` của vehicle-care.
- Chuyển `pages` ở `router.go:68` sang `pages.go`.
- Giữ thứ tự tắt như hiện nay: ngừng nhận request, đóng pool, đẩy nốt trace, rồi log.

### 2.4. `body.go` tách ba phần

| File | Nội dung |
|---|---|
| `node.go` | `Node`, `Mark`, `EmptyBody` |
| `text.go` | `ReadingMinutes`, `Excerpt`, `FirstImage`, `plainText` |
| `body_rules.go` | `nodeRules`, `markRules`, `CheckBody` và các hàm kiểm tra |

### 2.5. Một cách đổi "không có dòng nào" thành lỗi nghiệp vụ

Thêm `postgres.NotFound(err, missing, action)` vào `platform/postgres`, thay cho `notFound` (article), `translate` (auth)
và đoạn viết thẳng trong `media`. `deref` chỉ lặp ở hai nơi nên để nguyên.

---

## Giai đoạn 3: `shared/` rõ ràng hơn

### 3.1. Giao ước giữa kệ sách và trang đọc

`ReaderContext` và `OpenBook` đang nằm trong `shared/ui/Spine.tsx:16`, nên nhìn vào không biết hai feature nối với nhau qua đó.
Chuyển sang `shared/lib/readerContext.ts`, kèm hook `useReaderContext()` để `ReaderPage` và `Reader` không tự gọi
`useOutletContext`.

### 3.2. Tách `books.ts`

| Đích | Nội dung |
|---|---|
| `shared/domain/genres.ts` | `TOPICS`, `GENRES`, kiểu, `topicOf`, `genreName`, `hasDropCap` |
| `shared/domain/books.ts` | `Book`, `yearOf`, `formatDate`, `lengthOf` |
| `shared/ui/spineShape.ts` | `spineHeight`, `spineOffset` |
| `features/shelf/filters.ts` | `LENGTHS`, `Length`, chỉ kệ sách dùng |

Không để lại file trung chuyển `lib/books.ts`: sửa hết import trong cùng commit.

### 3.3. Query key có một nguồn

Tạo `shared/api/keys.ts` giữ gốc `['articles']` và `['admin']`. Dùng ở `articles.ts`, `session.ts`, `adminArticles.ts`,
`ArticlesPage.tsx`, `useDraft.ts`.

### 3.4. Câu báo lỗi chung có một nguồn

Tạo `shared/api/explain.ts`:

```ts
explain(error, { invalid_credentials: 'Tên hoặc mật khẩu chưa đúng.' })
```

- Hàm chung lo hai câu dự phòng: máy chủ lỗi, không có kết nối. Mỗi feature chỉ truyền câu theo mã lỗi của mình.
- Dùng ở `LoginPage`, `RequireAuth`, `editor/messages.ts`, `ShelfStates`.
- Câu ở `ShelfStates` sẽ đổi theo câu chung. Viết test cho câu mới trước khi sửa.

---

## Giai đoạn 4: chia nhỏ `editor`

### 4.1. Dời file, chưa sửa logic

Một commit chỉ có `git mv` và sửa import, để lịch sử từng file không đứt.

```text
features/editor/
  adminArticles.ts  # gọi API và kiểu DraftContent; đổi tên thành api.ts ở task 4.2
  messages.ts       # câu báo lỗi theo mã của editor
  list/             # ArticlesPage, ArticleTable
  draft/            # draftSaver, useDraft, opened, storedDoc
  compose/          # EditArticlePage, Composer, Conflict, Preview, Toolbar, các sheet, useArticleEditor
  publish/          # PublishSheet
  extensions/       # giữ nguyên
```

- Giữa các thư mục con, import bằng `@/features/editor/...`. ESLint cấm `../` và đã cho phép feature import chính nó.
- `storedDoc.ts` chuyển từ `shared/article` về đây vì chỉ editor dùng.
- `app/WritePages.tsx` đổi đường dẫn nhưng vẫn là nơi duy nhất tải editor, để người đọc không phải tải.

### 4.2. Tầng API không biết việc lưu nháp

`adminArticles.ts` đang import `whenSettled` từ `draftSaver`, và giữ cả nhãn trạng thái của giao diện.

- Chuyển `adminArticleQuery` sang `draft/articleQuery.ts`, nơi ghép `whenSettled` với `fetchArticle`.
- Chuyển `STATUSES` sang `list/statuses.ts`.
- Phần còn lại đổi tên thành `api.ts`, chỉ import từ `shared`.

### 4.3. `Composer` chỉ dựng layout

**Theo mẫu:** `client/src/components/log-entry/useLogEntryForm.ts` của vehicle-care

Tạo `compose/useComposerEditor.ts`. Hook này tạo trình soạn bằng `useArticleEditor`, giữ `message` và `request`, và trả về
`editor`, `addNote`, `editLink`, `describeFigure`, `addImage` cùng các hàm đóng thông báo, đóng sheet.

- `Composer` giữ `panel`, vì đó là chuyện của layout, và đóng panel trước khi gọi các hàm trên như hiện nay.
- Tách `ComposerHeader` và `Notice`.
- `useDraft` và `draftSaver` không đổi logic: đây là phần giữ chữ của người viết, đã có test riêng.

### 4.4. `Toolbar` theo loại khối

Tách `FigureTools`, `CodeTools`, `TableTools` và `ToolButtons`. `Toolbar` còn phần định dạng chữ và chọn bộ công cụ.
Giữ một `useEditorState` duy nhất, và giữ `onPointerDown` chặn mất focus để bàn phím điện thoại không đóng.

### 4.5. `PublishSheet` theo nhóm trường

Tách `SpinePreview`, `GenreFields`, `DetailFields`. `PublishSheet` giữ hai mutation, slug đang gõ và nút đăng.

**Xong giai đoạn 4 khi:**

- [x] `writing.test.tsx`, `draftSaver.test.ts`, `extensions.test.ts` qua mà chỉ đổi import.
- [x] `npm run build` vẫn tách editor thành file riêng, trang đọc không tải Tiptap.
- [x] Thử ở khung 375px bằng Chrome tự động: gõ, chèn ảnh, ghi chú, liên kết, đăng.
- [ ] Thử trên điện thoại thật: bàn phím không đóng khi bấm thanh công cụ.

---

## Giai đoạn 5: tài liệu

### 5.1. `AGENTS.md` ngắn

Khoảng 40 dòng, kèm `CLAUDE.md` chỉ chứa `@AGENTS.md`. Nội dung: nguồn chuẩn của từng thứ, lệnh kiểm tra, cách chạy một
test, những điều không được phá, và quy tắc hạ tầng chung. Chỉ dẫn link, không chép lại `architecture.md`.

### 5.2. Tách hiện tại khỏi kế hoạch

Chuyển phần chưa làm trong `architecture.md` (CI/CD, dữ liệu trên một node, video, tách frontend) sang `docs/roadmap.md`.
Cập nhật cây thư mục và tên package mới. Giữ các tiêu đề mà README đang trỏ tới: `#tdd`, `#chuẩn-giao-diện`.

---

## Kiểm tra

Sau mỗi task:

```bash
make lint
make test-unit
```

Sau mỗi giai đoạn:

```bash
make gen-check
make test
make build
```

`gen-check` báo lỗi khi còn thay đổi chưa commit trong `server` hoặc `web`, nên chạy sau khi commit.

Sau giai đoạn 0 và 4, chạy thêm `make test-e2e` với app nối vào database riêng `collections_test_e2e` và một tài khoản test,
rồi xóa database đó. E2E đăng bài thật nên không chạy trên `collections`.

Mốc ngày 01/01/2027: `go test -short` qua, 136 test web qua, `golangci-lint`, ESLint, kiểm tra kiểu và Prettier không có lỗi.
Chưa chạy: test cần container, e2e.

## Rủi ro

| Rủi ro | Mức | Cách giảm |
|---|---|---|
| Test xóa nhầm database của app khác trên `local-pg` | Thấp, hậu quả nặng | Chỉ xóa đúng tên vừa tạo; tên luôn có tiền tố `collections_` và đuôi ngẫu nhiên |
| Password lộ qua log của `make` hoặc danh sách tiến trình | Vừa | Ẩn dòng lệnh, truyền qua env, không đưa vào tham số |
| Chia `Composer` làm mất focus, con trỏ hoặc bản nháp | Vừa | Không đổi `draftSaver`, chạy `writing.test.tsx` sau mỗi bước, thử tay trên khung điện thoại |
| Nhánh khác đang sửa `editor` bị xung đột khi dời file | Vừa | Merge việc đang dở trước 4.1, làm 4.1 trong một commit ngắn |

## Hoàn thành khi

- [x] Repo không còn file hay lệnh nào tự dựng Postgres hoặc S3.
- [x] Alias của package feature trong `cmd/app` theo một quy tắc và được linter kiểm tra.
- [x] Route hoặc khối bài viết lệch giữa Go, web và OpenAPI đều làm test đỏ.
- [x] `Composer`, `Toolbar`, `PublishSheet` mỗi file chỉ còn một việc.
- [x] Người mới đọc `AGENTS.md` là biết sửa ở đâu và kiểm tra bằng lệnh nào.
