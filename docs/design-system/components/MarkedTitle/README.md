Tựa bài có dấu được tô theo chủ đề, dùng phông Be Vietnam Pro gốc. Cần cung cấp: chủ đề và tựa.

- Trong React: `<MarkedTitle>{title}</MarkedTitle>` bên trong phần tử có `data-topic`.
- Cách làm: chữ thật chỉ hiện màu ở vùng của dấu, một lớp phủ vẽ phần thân chữ không dấu bằng `ink`. Chữ vẫn chọn, sao chép và tìm trong trang được.
- Hai mốc cắt trong class `marked-word` tính theo số đo của Be Vietnam Pro ExtraBold. Đổi phông tựa thì phải tính lại.
- Tựa không có dấu, như tiếng Anh, thì đặt biểu tượng chủ đề trước tựa.
- **Không** tô dấu trong thân bài, không tô cả chữ, không dùng hai màu trong một tựa. Trên bìa đậm, dấu cùng màu với chữ.

## Code

- [`shared/ui/MarkedTitle.tsx`](../../../../web/src/shared/ui/MarkedTitle.tsx)
- [`shared/theme/index.css`](../../../../web/src/shared/theme/index.css)
