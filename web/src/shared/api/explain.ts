import { ApiError, type ErrorCode } from './client';

/** What a screen says for the codes it knows. */
export type Messages = Partial<Record<ErrorCode, string>>;

/** Turns a failure into words. Without a message for its code, it says who did not answer: the server or the network. */
export const explain = (error: unknown, messages: Messages = {}) =>
  error instanceof ApiError
    ? (messages[error.code] ?? 'Máy chủ chưa xử lý được. Thử lại sau ít phút.')
    : 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
