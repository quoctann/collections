# Hướng dẫn cho agent

Website cá nhân một người viết: Go phục vụ cả API lẫn React trong một binary. Ưu tiên ít thành phần.

## Nguồn chuẩn

| Cần biết | Đọc |
|---|---|
| Kiến trúc, quy ước, cách thêm feature | [docs/architecture.md](docs/architecture.md) |
| Giao diện: quy tắc và token | [docs/design-system/README.md](docs/design-system/README.md), rồi `components/<Tên>/README.md` |
| Hợp đồng API | `api/openapi.yaml`, sửa xong chạy `make gen` |
| Logic có ở cả Go và web | `api/contract/`, hai phía cùng test bằng dữ liệu này |
| Schema database | `server/schema.sql`, sửa xong chạy `make migration name=...` |
| Việc chưa làm | [docs/roadmap.md](docs/roadmap.md) |

## Kiểm tra

- Nhanh, không cần hạ tầng: `make test-unit`. Đầy đủ: `make check` (lint và mọi test).
- Một test Go, từ `server/`: `go test ./internal/article/app -run TestPublish`.
- Một test web, từ `web/`: `npx vitest run src/features/editor/draft/draftSaver.test.ts`.
- Theo TDD: viết test cho hành vi trước, xem nó đỏ, rồi mới viết code.

## Hạ tầng local

Postgres và RustFS là container dùng chung, đã chạy sẵn; địa chỉ nằm trong `server/.env`. **Không** thêm file compose,
Testcontainers hay lệnh tự dựng hạ tầng. Test tự tạo và xóa database, bucket riêng; không chạy test hay e2e trên database
`collections`. Chi tiết: [Hạ tầng khi phát triển](docs/architecture.md#hạ-tầng-khi-phát-triển).

## Không được phá

- Import một chiều: web `app → features → shared`; Go `adapter → app → domain`. Feature không import nhau, chỉ
  `web/src/app` và `server/cmd/app` nối chúng lại. Linter và `boundaries_test.go` kiểm tra; đừng nới quy tắc để cho qua.
- Không sửa tay code sinh ra: `platform/api/types.gen.go`, `*/db/`, `web/src/shared/api/schema.d.ts`.
- Không sửa migration đã chạy trên production.
- Lưu nháp luôn gửi lại nguyên chuỗi `updatedAt` đã đọc; đổi sang `Date` làm mất micro giây và gây xung đột giả.
- `draftSaver` giữ chữ của người viết: không bỏ bản dự phòng trên máy, không tự ghi đè khi có xung đột.
- Người đọc không tải trình soạn: chỉ `web/src/app/WritePages.tsx` được import `features/editor`.
- Thêm khối hoặc thuộc tính vào trình soạn: sửa `body_rules.go`, `storedDoc.ts` và thêm case vào `api/contract/article.json`.
- Thêm trang cấp một: thêm vào `api/contract/routes.json`, test sẽ báo nơi còn thiếu.
