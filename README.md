# collections

Website cá nhân của Quốc Tấn: nơi đăng bài viết nhiều thể loại, ảnh và phim ngắn,
đồng thời lưu giữ kỷ niệm.

## Lộ trình

- **P0 — Định hình thiết kế (đã chốt).** Chuẩn giao diện là
  [design system Văn, Kỹ, Nghệ](docs/design-system/README.md), thay cho prototype HTML ban đầu.
- **P1 — Chọn công nghệ (đã chốt).** React, Go và Postgres; quyết định nằm trong
  [Kiến trúc](docs/architecture.md).
- **P2 — Xây dựng (đang làm).** Đã có đọc, tìm, đăng nhập, viết, đăng bài và tải ảnh.
  Chỉ một người biên tập nên không cần phân quyền phức tạp; ưu tiên ít thành phần để dễ bảo trì.
- **P3 — Triển khai.** Chạy trên k3s tự quản lý và đăng những bài viết đầu tiên.

## Giao diện

Nội dung chia theo ba chủ đề: **Văn** (tản văn, tự truyện, luận, ký), **Kỹ** (blog dev, khoa học)
và **Nghệ** (nhiếp ảnh, video, đồ hoạ, infographic).

Đọc [Chuẩn giao diện](docs/architecture.md#chuẩn-giao-diện) trước khi làm giao diện mới.

## Phát triển

Code viết theo [TDD](docs/architecture.md#tdd): test khóa hành vi trước, triển khai sau.
Chạy `make` để xem mọi lệnh.

Cần Go 1.27, Node 22 và Docker. Lần đầu:

```sh
make setup      # thư viện, công cụ, server/.env
make up         # Postgres và RustFS
make migrate
make user       # tạo tài khoản để viết bài
make dev        # mở http://localhost:5173
```

## Prototype cũ

Prototype P0 (Viết, Ảnh, Phim và Bàn biên tập) không còn được dùng làm chuẩn. Có thể xem lại
trong lịch sử git ở commit `345fc05`.
