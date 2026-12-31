# Kiến trúc Collections (P1)

Tài liệu tham chiếu cho người và agent xây dựng từ P2 trở đi. Chốt ngày 29/12/2026.

## Tổng quan

Website cá nhân có một người viết, nên ưu tiên ít thành phần và dễ bảo trì.
React được build thành file tĩnh rồi nhúng vào binary Go. Khi chạy chỉ có một ứng dụng,
một Postgres và một RustFS, không cần Node hay Nginx.

```text
Trình duyệt ──→ Ingress (k3s) ──→ collections (Go) ──→ Postgres, RustFS
                                   ├─ /api/*     JSON
                                   ├─ /assets/*  JS, CSS, font
                                   ├─ /media/*   ảnh, đọc từ RustFS
                                   └─ còn lại    index.html (bài viết có thêm meta)
```

## Quyết định chính

| Quyết định | Lý do | Đánh đổi |
|---|---|---|
| Go phục vụ cả API lẫn React | Một thứ để deploy và rollback; web và API cùng phiên bản; không cần CORS | Sửa CSS cũng phải build lại image |
| Go chèn meta và dữ liệu bài vào HTML | Link chia sẻ có tựa và ảnh; đăng bài là có ngay, không build lại | Thân bài vẫn cần JavaScript để hiện |
| Hexagonal theo feature | Thêm feature mà ít đụng feature cũ | Nhiều file hơn so với chia theo tầng |
| sqlc theo feature, chạy trên pgx | Viết SQL thật; sai cột hoặc kiểu bị bắt lúc sinh code | Vướng với query động |
| Atlas Community sinh migration, goose chạy | Mỗi công cụ một vai; bản Community dùng Apache 2.0 | Giữ `atlas.sum` khớp với file; thiếu một số tính năng Postgres |
| RustFS lưu media, truy cập qua API S3 | Tự lưu được, local và k3s giống nhau; đổi sang R2 chủ yếu là đổi cấu hình | Tự lo dung lượng và sao lưu |
| Đăng nhập bằng tên và mật khẩu | Đủ cho một người viết | Tự lo băm mật khẩu và chống dò; OAuth thêm sau |
| Một node k3s | Đơn giản, chấp nhận website ngừng khi node hỏng | Dữ liệu phải có bản sao ngoài node |
| Nối dependency bằng tay | Thiếu dependency là lỗi biên dịch | Tự viết phần khởi động và tắt |
| Design system Văn, Kỹ, Nghệ là chuẩn giao diện, thay prototype P0 | Có sẵn quy tắc, token và hình từng màn hình | Video, ảnh chia sẻ và trang soạn cho máy tính mới chỉ có thiết kế |

**Không dùng ở MVP:** fx, GORM, sqlx, Redis, message queue, GraphQL, microservice, Helm chart riêng.

- Xem lại **fx** khi phần nối tay khó theo dõi, hoặc có nhiều tiến trình dùng chung nhiều module.
- Khi **query động** vướng với sqlc, viết riêng query đó bằng pgx và `pgx.RowToStructByName`,
  vẫn trong adapter Postgres của feature.

## Cấu trúc repo

```text
api/
  openapi.yaml              # hợp đồng chung, sinh kiểu cho Go và TypeScript
  contract/                 # dữ liệu test chung cho logic có ở cả Go và TypeScript
web/                        # React
server/                     # Go
deploy/                     # manifest k3s (P3, chưa có)
docs/
  design-system/            # quy tắc giao diện và token
Makefile                    # mọi lệnh dùng khi phát triển
compose.yaml                # Postgres và RustFS khi phát triển
Dockerfile
.github/workflows/          # P3, chưa có
```

### Lệnh phát triển

Chạy `make` để xem danh sách. Khi có CI (P3), CI gọi cùng các lệnh này để kết quả giống máy local.

| Khi | Lệnh |
|---|---|
| Lần đầu | `make setup`, `make up`, `make migrate`, `make user` |
| Làm việc hằng ngày | `make dev` |
| Đang viết code theo TDD | `make test-unit`, `make test-watch` |
| Đổi OpenAPI hoặc query | `make gen` |
| Đổi bảng | `make migration name=...`, đọc file sinh ra, `make migrate` |
| Trước khi mở pull request | `make check` |

`make setup` cài thư viện, golangci-lint (vào `bin/`) và tạo `server/.env` từ `server/.env.example`.
sqlc và oapi-codegen ghim bằng `go tool` trong `go.mod`. Atlas chạy bằng container, phiên bản ghim ở `compose.yaml`.

## Frontend

Vite, React, TypeScript (`strict`), Tailwind v4, React Router, TanStack Query, Zustand.

```text
web/src/
  app/                      # khởi động, router, provider, layout
  features/
    shelf/  reader/  editor/  media/  auth/
  shared/
    api/                    # client và kiểu sinh từ OpenAPI
    article/                # hiển thị khối bài viết, reader và editor cùng dùng
    ui/  lib/  theme/
```

Import đi một chiều: `app → features → shared`. Feature không import feature khác; ESLint chặn việc này.

### State đặt ở đâu

| Loại | Nơi giữ |
|---|---|
| Dữ liệu từ API | TanStack Query |
| Tìm kiếm, bộ lọc, sắp xếp | URL |
| Giao diện dùng chung nhiều trang: cỡ chữ | Zustand |
| Bản nháp đang viết và việc lưu nháp | Hook `useDraft` của `editor` |
| Chỉ một component cần | `useState` |

Không chép dữ liệu API vào Zustand. Mỗi feature có store riêng nếu cần, không có một store chung cho cả ứng dụng.

### Quy ước

- Prettier dùng cấu hình theo AirBnB (100 cột, có dấu chấm phẩy, nháy đơn, dấu phẩy cuối), kèm plugin sắp thứ tự
  class Tailwind.
- ESLint lo lỗi, ranh giới import và các quy tắc AirBnB giúp dễ đọc: luôn có `{}`, không lồng toán tử ba ngôi,
  dòng trống giữa các cụm xử lý. `eslint-config-airbnb` chưa hỗ trợ flat config nên các quy tắc được khai báo
  trực tiếp trong `eslint.config.js`.
- Trình soạn bài (Tiptap) chỉ tải ở trang viết; người đọc không phải tải.
- Khi phát triển, Vite chuyển `/api` và `/media` sang Go ở cổng 8080.

### Chuẩn giao diện

Mỗi thứ có một nguồn: quy tắc và token ở [docs/design-system/](design-system/README.md), code ở `web/`, hình các màn hình ở
[artifact](https://claude.ai/artifact/TvSYwVeKMqHvrtToDBT9zc). Đọc `README.md` trong thư mục đó trước, rồi tới
`components/<Tên>/README.md` của phần đang làm.

- `tokens.json` là giá trị gốc. `web/src/shared/theme/theme.css` chuyển token thành class Tailwind;
  `theme.test.ts` báo khi hai bên lệch nhau.
- Tên class trùng tên token: `ground` thành `bg-ground`, `title` thành `text-title` (kèm giãn dòng, độ đậm, khoảng chữ),
  `radius-2` thành `rounded-2`. Khoảng cách dùng thang 4px của Tailwind: `space-20` là `p-5`.
- Bảng màu mặc định của Tailwind bị tắt để không ai lỡ dùng màu ngoài hệ.
- Có giao diện sáng và tối. Màu theo chủ đề: đặt `data-topic` (`literature`, `tech`, `art`) ở phần tử cha, rồi dùng
  `bg-cover`, `bg-cloth`, `text-on-cover`, `text-mark` bên trong. Không viết điều kiện màu trong từng component.
- Khi đổi thiết kế: sửa quy tắc hoặc token trong repo cùng lúc với code. Thử hình trên artifact thì chép kết quả đã chốt
  về đây, không chép mã React.

Quy tắc và token lấy từ artifact phiên bản `1798549508-eff8`, ngày 29/12/2026.

## Backend

| Việc | Thư viện |
|---|---|
| HTTP | Gin |
| Lệnh | Cobra |
| Cấu hình | godotenv, env v11 (`caarlos0/env`) |
| Log, trace | zap, OpenTelemetry |
| DB | pgx, sqlc |
| Migration | Atlas, goose |

```text
server/
  cmd/app/                  # Cobra: serve, migrate, user; nối dependency
  schema.sql                # schema mong muốn, đầu vào của Atlas
  migrations/               # file goose do Atlas sinh, kèm atlas.sum
  sqlc.yaml
  internal/
    article/
      domain/               # entity và quy tắc
      app/                  # use case và port (interface)
      adapter/http/         # handler Gin, DTO
      adapter/postgres/     # queries/, db/ (sinh ra), repository
    media/  auth/           # app và adapter; kiểu dữ liệu nằm luôn trong app
    boundaries_test.go      # chặn feature import nhau
    platform/               # config, logger, tracing, postgres, httpserver
    webui/                  # nhúng dist, chèn meta
```

### Ranh giới

- `domain` không import Gin, pgx, zap hay code sinh ra. `app` chỉ biết `domain` và các port.
- `media` và `auth` ít quy tắc nên chưa có `domain`. Tách ra khi có quy tắc riêng cần test độc lập.
- Struct của sqlc không ra khỏi `adapter/postgres`; DTO không ra khỏi `adapter/http`.
- Chỉ tạo interface ở ranh giới thật: DB, object storage, OAuth, hoặc feature khác.
- Feature không import nhau; `internal/boundaries_test.go` tự kiểm tra cả feature mới. Bên cần khai báo interface nhỏ, `cmd/app` truyền bên cung cấp vào.
- `platform` chỉ chứa hạ tầng, không chứa nghiệp vụ và không import feature.
- Logic buộc phải có ở cả Go và TypeScript (số phút đọc, địa chỉ link và ảnh, route cấp một) thì
  test chung bằng dữ liệu trong `api/contract/`.
- Chấp nhận lặp lại ít code. Chỉ tách dùng chung khi có 2-3 nơi cần cùng một thứ vì cùng một lý do.

### Định dạng code Go

- Mỗi bước xử lý cách nhau một dòng trống; `wsl_v5` và `nlreturn` kiểm tra việc này.
- Struct có từ hai field trở lên thì mỗi field một dòng. Trong test, giá trị nhỏ như một `Node` được để một dòng.
  Chưa có linter cho quy tắc này nên cần để ý khi review.
- Dòng dài tối đa 120 ký tự, `golines` tự ngắt. `make fmt` sửa được phần lớn.

### Thêm một feature

1. Tạo `internal/<feature>/` với `app`, `adapter`, thêm `domain` khi có quy tắc riêng.
2. Sửa `schema.sql`, sinh migration, viết query và thêm một khối vào `sqlc.yaml`.
3. Thêm endpoint vào `api/openapi.yaml` rồi sinh lại kiểu.
4. Nối vào `cmd/app`.
5. Tạo `web/src/features/<feature>/` và khai báo route.

Nếu nội dung mới chỉ khác cách hiển thị, thêm trường hoặc loại khối vào `article`.
Chỉ tách feature khi có dữ liệu và quy tắc riêng.

### sqlc theo feature

```yaml
version: "2"
sql:
  - engine: postgresql
    schema: migrations
    queries: internal/article/adapter/postgres/queries
    gen:
      go:
        package: db
        out: internal/article/adapter/postgres/db
        sql_package: pgx/v5
        omit_unused_structs: true
  # mỗi feature một khối tương tự
```

### Migration

1. Sửa `schema.sql`.
2. Atlas so sánh và sinh file vào `migrations/` theo định dạng goose.
3. Đọc lại file sinh ra. Nếu sửa tay thì cập nhật lại `atlas.sum`.
4. `collections migrate up` chạy migration bằng goose; file được nhúng trong binary.

Dùng **Atlas Community** (Apache 2.0), không dùng bản mặc định vì bản đó theo giấy phép riêng của Ariga.
Image là `arigaio/atlas:<phiên bản>-community`, `make migration` tự gọi nên không cần cài trên máy.

- Bản Community không quản lý extension, view, function và trigger. Khi cần, ví dụ `unaccent`,
  viết tay file goose.
- `migrate lint` là tính năng trả phí, nên đọc kỹ file sinh ra thay cho bước này.
- File migration theo định dạng goose, nên bỏ Atlas thì vẫn viết tay và chạy tiếp được.

Không sửa migration đã chạy trên production. Migration phải tương thích với phiên bản ứng dụng
ngay trước đó, để quay lại image cũ mà không phải lùi schema.

### Cấu hình, log và trace

- godotenv chỉ nạp `.env` ở local và bỏ qua nếu không có file. Trên k3s dùng biến môi trường thật.
- env v11 đọc vào struct có kiểu. Thiếu hoặc sai biến bắt buộc thì dừng ngay khi khởi động.
- zap ghi JSON ra stdout, kèm `trace_id` và `span_id` của request. Alloy gom log từ pod về Loki.
- Logger đi theo `context`: middleware đặt logger vào context của request, tầng nào cần thì gọi
  `logger.From(ctx)`. Dòng log tự có `trace_id` và `span_id` của span hiện tại.
- `domain` và `app` không ghi log mà trả lỗi có ngữ cảnh lên trên. Adapter và `platform` được ghi log.
- Mỗi request là một trace, bên trong có span cho từng query Postgres (tên lấy từ sqlc) và từng lần gọi S3.
  Không đưa giá trị tham số của query vào trace.
- Trace gửi tới Alloy qua OTLP rồi về Tempo. Dùng stack LGTM đang chạy sẵn, không dựng thêm.
  Alloy không phản hồi thì website vẫn phải chạy bình thường.
- Không ghi mật khẩu, cookie, token hay nội dung bản nháp vào log.
- Có `/healthz` (tiến trình còn sống) và `/readyz` (kết nối được Postgres).
- Khi nhận tín hiệu tắt: ngừng nhận request, chờ request đang chạy, đẩy nốt trace, đóng pool.

### Đăng nhập

```text
users      id, username (unique), password_hash, created_at, updated_at
sessions   token_hash (khóa chính), user_id, expires_at, created_at
```

- Không có trang đăng ký. Tạo tài khoản và đặt lại mật khẩu bằng lệnh `collections user`,
  nhập mật khẩu khi được hỏi, không truyền qua tham số.
- Băm mật khẩu bằng Argon2id. Session là chuỗi ngẫu nhiên; DB chỉ lưu bản băm.
- Cookie đặt `HttpOnly`, `Secure`, `SameSite=Lax`. Request thay đổi dữ liệu phải có `Origin` đúng tên miền.
- Mỗi IP được sai 5 lần trong 15 phút. Báo lỗi giống nhau dù sai tên hay sai mật khẩu.
- Trên k3s phải đặt `TRUSTED_PROXIES` là dải IP của ingress. Thiếu nó, server chỉ thấy IP của ingress,
  nên người lạ gõ sai cũng khóa luôn chủ nhà.
- Đổi mật khẩu thì xóa mọi session cũ.

Khi thêm OAuth, tạo bảng `user_identities` trỏ về `users`. Session và phần còn lại giữ nguyên.

### Ảnh và object storage

```text
media   id, storage_key (unique), kind, mime_type, size, width, height, status, created_at
```

- `media/app` khai báo port lưu trữ gồm ghi, đọc (kể cả một đoạn), xóa. Một adapter S3 dùng cho cả
  RustFS và R2; địa chỉ, khóa và tên bucket lấy từ cấu hình.
- Chỉ dùng các thao tác S3 cơ bản, không dựa vào tính năng riêng của RustFS.
- Bucket không công khai. Go phục vụ ảnh qua `/media/<id>`, và bài viết chỉ lưu địa chỉ này.
  Nhờ vậy đổi sang R2 không phải sửa bài cũ.
- `id` là chuỗi ngẫu nhiên khó đoán, file đã lưu không bị ghi đè nên cache dài hạn được.
- MVP tải ảnh lên qua Go. Server kiểm tra loại file theo nội dung và giới hạn dung lượng.

Chuyển sang R2: chép toàn bộ object, giữ nguyên `storage_key`, rồi đổi cấu hình.

### Hướng mở rộng cho video

MVP **không** triển khai video. Các điểm giữ sẵn:

- `media.kind` và `media.status` đủ chỗ cho loại `video` và trạng thái đang xử lý.
- Khối `video` sau này chỉ trỏ tới `media`, không chứa địa chỉ file phát.
- Trình soạn chưa cho chọn thể loại `video` đến khi có khối này.

Khi làm: trình duyệt tải thẳng file gốc lên storage bằng địa chỉ ký sẵn; một tiến trình riêng, ví dụ
`collections worker`, chuyển mã thành HLS nhiều mức chất lượng; hàng đợi có thể nằm trong Postgres.
Lúc đó cân nhắc R2 và CDN để băng thông không dồn vào node.

## Bài viết và link chia sẻ

Mỗi bài có một link ngay sau tên miền, ví dụ `/can-gac-cua-ngoai`.

```text
articles          id, slug (unique), status, published_at, created_at, updated_at
article_contents  article_id, kind (draft | published), title, genre, featured, drop_cap,
                  summary, cover_media_id, minutes, length_label, body (jsonb), updated_at;
                  khóa chính (article_id, kind)
article_slugs     slug (khóa chính), article_id    ← mọi slug từng dùng, gồm slug hiện tại
```

- `article_contents` tách bản nháp khỏi bản đã đăng, nên sửa nháp không làm đổi trang công khai.
- `drop_cap` để trống thì theo chủ đề: Văn bật, Kỹ và Nghệ tắt.
- `minutes` do server tính từ `body` khi lưu. `length_label` thay số phút khi cần, ví dụ "3 ảnh".
- Lưu nháp phải gửi kèm `updated_at` đã đọc. Nếu nháp đã đổi ở máy khác thì server báo xung đột,
  không ghi đè.

### Chủ đề và thể loại

Chỉ lưu `genre`; chủ đề suy ra từ thể loại nên hai giá trị không thể lệch nhau.

| Chủ đề | Thể loại (`genre`) |
|---|---|
| Văn (`literature`) | `essay`, `memoir`, `critique`, `reportage` |
| Kỹ (`tech`) | `dev-blog`, `science` |
| Nghệ (`art`) | `photography`, `video`, `graphics`, `infographic` |

Ảnh và phim là thể loại của `article`, không phải feature `album` hay `film` riêng.

### Thân bài

`body` là cây khối JSON của Tiptap: khối đó là gì, không lưu cỡ chữ hay màu. Server chỉ nhận các loại
khối và thuộc tính đã biết, đồng thời kiểm tra địa chỉ link và ảnh. Web hiện chưa có khối video.

### Quy tắc slug

- Sinh từ tựa, bỏ dấu, sửa được trước khi đăng. Trùng thì thêm hậu tố `-2`, `-3`.
- Đổi tựa sau khi đăng không đổi slug.
- Chủ động đổi slug thì slug cũ chuyển hướng 301 sang slug mới và không cấp cho bài khác.
- Không cho dùng tên dành riêng: `api`, `assets`, `media`, `login`, `write`, `about`,
  `healthz`, `readyz`.
  Thêm trang cấp một mới thì thêm vào `api/contract/routes.json`; test sẽ báo những nơi còn thiếu.

### Go trả HTML

| Yêu cầu | Kết quả |
|---|---|
| Slug của bài đã đăng | 200, `index.html` kèm tựa, mô tả, thẻ Open Graph, canonical và dữ liệu bài |
| Slug cũ của bài đang đăng | 301 sang slug hiện tại |
| Bài nháp, bài đã ẩn, slug không tồn tại | 404, vẫn trả `index.html` để React hiện trang không tìm thấy; không lộ tựa |
| `/assets/*`, `/media/*` không tồn tại | 404, không trả `index.html` |
| `/api/*` không tồn tại | 404 dạng JSON |

- Mọi giá trị chèn vào HTML phải được escape, kể cả JSON đặt trong thẻ `script`.
- React dùng dữ liệu chèn sẵn làm dữ liệu ban đầu của TanStack Query, không gọi API lần nữa.
- File trong `/assets/` có hash trong tên nên cache dài hạn. `index.html` luôn kiểm tra lại với máy chủ.

Ứng dụng chat có thể giữ khung xem trước cũ một thời gian sau khi sửa tựa hoặc ảnh.

### Tìm kiếm

Tải mục lục nhẹ (tựa, slug, thể loại, độ dài, ngày, nên đọc trước) một lần rồi lọc ở trình duyệt, không phân biệt dấu.
Khi cần tìm trong thân bài thì dùng `unaccent` của Postgres.

## Build

```text
1. Node   web/                    → dist/
2. Go     server/ + dist/         → một binary (go:embed)
3. Image  chỉ chứa binary, chạy bằng user không phải root
```

`go:embed` không đọc được thư mục ngoài package, nên Dockerfile chép `web/dist` vào
`server/internal/webui/dist` trước khi build Go. Repo giữ sẵn một file trống ở đó
để `go build` và `go test` chạy được khi chưa build web.

### Khi cần tách frontend

Chỉ `webui` biết đến frontend, và React chỉ nói chuyện với Go qua `/api`. Khi tách:

1. Đưa `/assets/*` sang nơi phục vụ file tĩnh khác.
2. Giữ HTML của bài viết đi qua Go để link chia sẻ còn khung xem trước.
3. Giữ cùng tên miền qua ingress để cookie đăng nhập không phải đổi.

## CI/CD

Phần này làm ở P3, hiện chưa có trong repo.

**Pull request:** chạy lint, kiểm tra kiểu, test và build cho cả hai phía. Sinh lại code từ OpenAPI
và sqlc; nếu khác với bản đã commit thì báo lỗi.

**Merge vào `master`:**

1. Build image, gắn tag theo commit và đẩy lên GHCR.
2. Cập nhật tag trong `deploy/`. Commit này không kích hoạt build lại.
3. Flux trong k3s kéo thay đổi về. Không cần mở API của cụm ra Internet.
4. Init container chạy `collections migrate up` trước khi phiên bản mới nhận request.

Quay lại phiên bản cũ bằng cách revert commit đổi tag. Secret trong repo được mã hóa bằng SOPS.

### Dữ liệu trên một node

Postgres và RustFS mỗi thứ một StatefulSet một bản chạy, ghim phiên bản image. Chấp nhận website
ngừng khi node hỏng, nhưng **không chấp nhận mất dữ liệu**: cả hai nằm chung một máy nên bản sao lưu
phải ở ngoài máy đó.

- Dùng job sao lưu đang chạy sẵn, không dựng thêm. Khi triển khai, đưa database `collections`
  và bucket RustFS của dự án vào job này.
- Sao lưu Postgres trước, object sau, để mọi ảnh mà DB nhắc tới đều có trong bản sao.
- Giữ nhiều ngày; xóa object ở RustFS không xóa ngay bản sao.
- Phải thử khôi phục cả Postgres lẫn ảnh thành công trước khi ra mắt.

## Kiểm thử

### TDD

Test khóa hành vi trước, code viết sau. Với mỗi hành vi:

1. **Đỏ:** viết một test mô tả hành vi, chạy và thấy nó hỏng đúng lý do, không phải vì lỗi biên dịch.
2. **Xanh:** viết ít code nhất để test qua.
3. **Dọn:** sửa cấu trúc khi mọi test vẫn xanh.

- Đi từng hành vi một, không viết sẵn cả loạt test.
- Test qua cửa mà bên ngoài dùng: use case, HTTP, hoặc giao diện như người dùng thấy. Không test hàm nội bộ
  hay thứ tự gọi hàm, để dọn code không làm hỏng test.
- Tên test nói lên hành vi, ví dụ `TestPublish_KeepsSlugWhenTitleChanges`.
- Sửa lỗi thì viết test tái hiện lỗi trước.
- Không sửa hay xóa test chỉ để cho qua. Hành vi thay đổi có chủ ý thì sửa test trước rồi mới sửa code.
- Test và code của cùng một hành vi nằm chung một commit.
- Không cần TDD cho code sinh ra, cấu hình, manifest và phần chỉ có trình bày. So giao diện với design system.

Bắt đầu một feature từ `domain` và `app` với port giả, rồi adapter, cuối cùng là giao diện.
Test cần container thì bỏ qua khi chạy `go test -short`, để vòng TDD luôn nhanh.

### Phạm vi

| Phần | Cách kiểm |
|---|---|
| `domain`, `app` | Go test, port giả |
| `adapter/postgres` | Go test với Postgres thật trong container |
| `media/adapter/s3` | Go test với RustFS trong container |
| `auth` | Sai mật khẩu, session hết hạn, giới hạn số lần thử, API viết từ chối khi chưa đăng nhập |
| `webui` | Meta, escape, 301, 404 và bài nháp không bị lộ |
| React | Vitest, Testing Library |
| Luồng chính | Playwright: đọc bài, tìm bài, viết và đăng bài |
