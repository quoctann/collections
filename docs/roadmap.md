# Việc chưa làm

Những phần đã chốt hướng nhưng **chưa có trong code**. Làm xong phần nào thì chuyển phần đó về
[Kiến trúc](architecture.md) và xóa ở đây.

## CI/CD

**Pull request:** chạy lint, kiểm tra kiểu, test và build cho cả hai phía. Sinh lại code từ OpenAPI
và sqlc; nếu khác với bản đã commit thì báo lỗi.

**Merge vào `master`:**

1. Build image, gắn tag theo commit và đẩy lên GHCR.
2. Cập nhật tag trong `deploy/`. Commit này không kích hoạt build lại.
3. Flux trong k3s kéo thay đổi về. Không cần mở API của cụm ra Internet.
4. Init container chạy `collections migrate up` trước khi phiên bản mới nhận request.

Quay lại phiên bản cũ bằng cách revert commit đổi tag. Secret trong repo được mã hóa bằng SOPS.

## Dữ liệu trên một node

Postgres và RustFS mỗi thứ một StatefulSet một bản chạy, ghim phiên bản image. Chấp nhận website
ngừng khi node hỏng, nhưng **không chấp nhận mất dữ liệu**: cả hai nằm chung một máy nên bản sao lưu
phải ở ngoài máy đó.

- Dùng job sao lưu đang chạy sẵn, không dựng thêm. Khi triển khai, đưa database `collections`
  và bucket RustFS của dự án vào job này.
- Sao lưu Postgres trước, object sau, để mọi ảnh mà DB nhắc tới đều có trong bản sao.
- Giữ nhiều ngày; xóa object ở RustFS không xóa ngay bản sao.
- Phải thử khôi phục cả Postgres lẫn ảnh thành công trước khi ra mắt.

## Hướng mở rộng cho video

MVP **không** triển khai video. Các điểm giữ sẵn:

- `media.kind` và `media.status` đủ chỗ cho loại `video` và trạng thái đang xử lý.
- Khối `video` sau này chỉ trỏ tới `media`, không chứa địa chỉ file phát.
- Trình soạn chưa cho chọn thể loại `video` đến khi có khối này.

Khi làm: trình duyệt tải thẳng file gốc lên storage bằng địa chỉ ký sẵn; một tiến trình riêng, ví dụ
`collections worker`, chuyển mã thành HLS nhiều mức chất lượng; hàng đợi có thể nằm trong Postgres.
Lúc đó cân nhắc R2 và CDN để băng thông không dồn vào node.

## Khi cần tách frontend

Chỉ `webui` biết đến frontend, và React chỉ nói chuyện với Go qua `/api`. Khi tách:

1. Đưa `/assets/*` sang nơi phục vụ file tĩnh khác.
2. Giữ HTML của bài viết đi qua Go để link chia sẻ còn khung xem trước.
3. Giữ cùng tên miền qua ingress để cookie đăng nhập không phải đổi.
