Một bài viết trên kệ, dưới dạng gáy sách. Cần cung cấp: `genre`, `title`, `minutes`, `featured`, và một ảnh nhỏ nếu là bộ ảnh.

- Chiều cao = 40px + 2.9px cho mỗi phút đọc, tối đa 150px. Từ 14 phút dùng `spine-lg`, ngắn hơn dùng `spine-md`.
- **Nên** giữ bìa đậm (`featured`) cho khoảng một phần ba số bài. Đậm hết thì không còn gì nổi bật.
- **Không** để tựa quá hai dòng.
- Đọc dở thì có dải đánh dấu (`bookmark`). Số phút còn lại đọc lên cho trình đọc màn hình.
- Khi lọc, gáy ngoài chủ đề thu còn 9px và ẩn chữ, không biến mất.
- Trên kệ ép (`Pile`), mỗi cuốn là một vệt cao bằng một phần ba số phút, ít nhất 3px. Cả kệ ép là một nút.

## Code

- [`shared/ui/Spine.tsx`](../../../../web/src/shared/ui/Spine.tsx)
- [`features/shelf/Pile.tsx`](../../../../web/src/features/shelf/Pile.tsx)

Chưa có ảnh nhỏ cho bộ ảnh.
