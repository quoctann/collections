import { topicOf } from '@/shared/domain/genres';
import type { Book } from '@/shared/domain/books';
import { Button } from '@/shared/ui/Controls';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';

/** The page is already open while the text is on its way. */
export function Waiting({
  book,
  failed,
  onRetry,
  onClose,
}: {
  book?: Book;
  failed: boolean;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <div
      data-topic={book && topicOf(book)}
      className="fixed inset-0 z-10 overflow-y-auto bg-ground"
    >
      <div className="flex min-h-15 items-center px-5 text-meta lg:px-8">
        <button type="button" onClick={onClose} className="min-h-11 underline underline-offset-4">
          Về kệ sách
        </button>
      </div>
      <div className="mx-auto max-w-[660px] px-5 pt-5">
        {book && (
          <h1 className="text-title text-balance lg:text-[52px]">
            <MarkedTitle>{book.title}</MarkedTitle>
          </h1>
        )}
        {failed ? (
          <div className="mt-6 grid justify-items-start gap-3.5">
            <p role="alert" className="text-meta">
              Chưa tải được bài này. Kiểm tra kết nối mạng rồi thử lại.
            </p>
            <Button primary onClick={onRetry}>
              Thử lại
            </Button>
          </div>
        ) : (
          <p role="status" className="mt-6 text-meta text-muted">
            Đang mở
          </p>
        )}
      </div>
    </div>
  );
}
