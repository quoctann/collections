import { savedArticles } from '@/shared/lib/savedArticles';
import { isApiError } from '@/shared/api/client';
import { Button } from '@/shared/ui/Controls';
import { Spine, type OpenBook } from '@/shared/ui/Spine';

const SKELETON = [
  [57, 0, 100],
  [81, 3, 94],
  [66, 0, 97],
  [104, 1, 99],
  [66, 4, 92],
];

/** Same shapes as real spines, so the shelf does not jump when books arrive. */
export function LoadingShelf() {
  return (
    <ul
      role="status"
      aria-label="Đang tải kệ sách"
      className="mt-7 max-w-[400px] border-b-6 border-ink"
    >
      {SKELETON.map(([height, offset, width], i) => (
        <li
          key={i}
          className="mt-0.5 animate-pulse rounded-2 bg-line motion-reduce:animate-none"
          style={{ height, marginLeft: `${offset}%`, width: `${width}%` }}
        />
      ))}
    </ul>
  );
}

export function UnreachableShelf({
  error,
  onRetry,
  onOpen,
}: {
  error: Error;
  onRetry: () => void;
  onOpen: OpenBook;
}) {
  const saved = savedArticles();

  return (
    <section className="grid max-w-[400px] justify-items-start gap-3.5 py-6">
      <h2 className="text-heading">Chưa tải được kệ sách</h2>
      <p role="alert" className="text-meta">
        {isApiError(error)
          ? 'Máy chủ chưa trả lời được. Thử lại sau ít phút.'
          : 'Mất kết nối mạng.'}
        {saved.length > 0 && ' Bài bạn đã mở trước đó vẫn đọc được.'}
      </p>
      <Button primary onClick={onRetry}>
        Thử lại
      </Button>
      {saved.length > 0 && (
        <ul className="mt-3 w-full border-b-6 border-ink">
          {saved.map((book, i) => (
            <Spine
              key={book.id}
              book={{ ...book, lengthLabel: 'đã lưu' }}
              index={i}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export function EmptyShelf() {
  return (
    <section className="grid max-w-[400px] gap-3.5 py-6">
      <h2 className="text-heading">Kệ còn trống</h2>
      <p className="text-meta">Bài đầu tiên sẽ nằm ở đây.</p>
      <div aria-hidden className="border-b-6 border-ink">
        <div className="grid h-[57px] place-items-center rounded-2 border-2 border-dashed border-muted text-meta text-muted">
          Chỗ cho cuốn đầu tiên
        </div>
      </div>
    </section>
  );
}
