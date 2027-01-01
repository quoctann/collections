import { useState } from 'react';
import type { Book } from '@/shared/domain/books';
import { Button } from '@/shared/ui/Controls';
import { Spine } from '@/shared/ui/Spine';
import type { OpenBook } from '@/shared/lib/readerContext';

const PAGE_SIZE = 24;

interface Props {
  found: Book[];
  query: string;
  columns: number;
  onOpen: OpenBook;
  onReset: () => void;
}

export function SearchResults({ found, query, columns, onOpen, onReset }: Props) {
  const [showsAll, setShowsAll] = useState(false);
  const results = showsAll ? found : found.slice(0, PAGE_SIZE);

  return (
    <section className="pt-2 lg:pt-7">
      <div className="mb-2 flex items-baseline justify-between text-meta">
        <p role="status">{found.length > 0 && `${found.length} cuốn khớp`}</p>
        <button onClick={onReset} className="min-h-11 underline underline-offset-4">
          Về lại kệ
        </button>
      </div>
      {found.length === 0 ? (
        <p className="border-t-6 border-ink py-8 text-meta">
          Chưa có cuốn nào khớp{query && ` với “${query}”`}. Thử từ ngắn hơn hoặc bỏ bớt bộ lọc.
        </p>
      ) : (
        <div className="grid items-start gap-7 lg:grid-cols-3">
          {Array.from({ length: columns }, (_, column) => {
            const stack = results.filter((_, i) => i % columns === column);

            return (
              stack.length > 0 && (
                <ul key={column} className="border-b-6 border-ink">
                  {stack.map((b, i) => (
                    <Spine
                      key={b.id}
                      book={b}
                      index={i * columns + column}
                      query={query}
                      onOpen={onOpen}
                    />
                  ))}
                </ul>
              )
            );
          })}
        </div>
      )}
      {found.length > results.length && (
        <Button onClick={() => setShowsAll(true)} className="mt-4">
          Hiện {found.length - results.length} cuốn còn lại
        </Button>
      )}
    </section>
  );
}
