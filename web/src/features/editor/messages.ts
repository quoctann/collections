import { ApiError, type ErrorCode } from '@/shared/api/client';

const BY_CODE: Partial<Record<ErrorCode, string>> = {
  draft_conflict: 'Bài này vừa được sửa ở nơi khác.',
  title_required: 'Bài cần có tựa trước khi đăng.',
  invalid_slug:
    'Đường dẫn này không dùng được. Chỉ dùng chữ không dấu, số và gạch nối, tránh tên dành riêng như write hay about.',
  invalid_body: 'Trong bài có phần máy chủ không nhận. Bỏ phần vừa chèn rồi thử lại.',
  not_published: 'Bài chưa đăng lần nào nên chưa thể hiện trên kệ.',
  not_found: 'Bài này không còn trên máy chủ.',
  unauthorized: 'Phiên đăng nhập đã hết. Đăng nhập lại để lưu tiếp.',
  file_too_large: 'Hình này quá nặng. Chọn hình nhỏ hơn.',
  unsupported_media: 'Máy chủ không nhận loại hình này. Dùng JPEG, PNG, WebP hoặc GIF.',
};

export const explain = (error: unknown) =>
  error instanceof ApiError
    ? (BY_CODE[error.code] ?? 'Máy chủ chưa xử lý được. Thử lại sau ít phút.')
    : 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
