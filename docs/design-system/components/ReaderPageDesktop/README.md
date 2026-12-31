Trang đọc trên desktop: một cột chữ 620px ở giữa, ghi chú nằm ở lề phải ngang với câu được chú thích.

- Khoảng trống hai bên là chủ ý. Không đặt danh sách bài liên quan cạnh chữ đang đọc.
- Hình cỡ `side` lấn ra lề trái 130px, chữ chảy bên phải. Lề phải để dành cho ghi chú, nên hai thứ không đụng nhau.
- Đặt hình `side` ngay trước đoạn văn dài. Mục, câu trích, ngắt đoạn, khối mã luôn bắt đầu dưới hình.
- Màn hình hẹp hơn 1100px thì ghi chú và hình `side` quay về trong cột như mobile.

## Code

- [`features/reader/Reader.tsx`](../../../../web/src/features/reader/Reader.tsx)
- [`shared/article/article.css`](../../../../web/src/shared/article/article.css)
