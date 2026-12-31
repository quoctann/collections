Các khối dựng nên một bài viết. Mọi quy tắc nằm trong class `prose`, dùng chung cho trang đọc và trang soạn.

- Chữ cái đầu: class `drop-cap`; thêm `drop-cap-marked` nếu chữ có dấu, `drop-cap-horn` nếu là Ơ hoặc Ư. Hàm `dropCapOf` tự chọn.
- Các số đo của `drop-cap` tính theo Literata, giãn dòng 1.72. Đổi phông thân bài hoặc giãn dòng thì tính lại.
- Câu trích là `blockquote`, nguồn là `footer.quote-source`. Dấu “ ” nằm trong CSS, đừng gõ vào nội dung.
- Hình là `figure.figure` với `data-size` là `column`, `full` hoặc `side`.
- Ngắt đoạn là `hr`. Ghi chú là `button.note-ref` cùng `aside.note`.
- **Không** đổi màu chữ, cỡ chữ hay phông cho riêng một bài.

## Code

- [`shared/article/Article.tsx`](../../../../web/src/shared/article/Article.tsx)
- [`shared/article/article.css`](../../../../web/src/shared/article/article.css)
- [`shared/article/dropCap.ts`](../../../../web/src/shared/article/dropCap.ts)
