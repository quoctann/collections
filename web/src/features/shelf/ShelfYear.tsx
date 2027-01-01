import { useState } from 'react';
import { topicOf, type Topic } from '@/shared/domain/genres';
import type { Book } from '@/shared/domain/books';
import { Pile } from './Pile';
import { Spine } from '@/shared/ui/Spine';
import type { OpenBook } from '@/shared/lib/readerContext';

interface Props {
  year: string;
  books: Book[];
  topic: Topic | '';
  /** Books shown in full before the pile is opened. */
  limit: number;
  onOpen: OpenBook;
}

export function ShelfYear({ year, books, topic, limit, onOpen }: Props) {
  const [expanded, setExpanded] = useState(false);
  const showsAll = expanded || (limit > 0 && books.length - limit < 4);
  const visible = showsAll ? books : books.slice(0, limit);
  const rest = books.slice(visible.length);

  return (
    <section aria-label={`Kệ ${year}`}>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-spine-md">{year}</h2>
        {expanded ? (
          <button
            onClick={() => setExpanded(false)}
            className="min-h-11 text-meta text-muted underline underline-offset-4"
          >
            Gập lại
          </button>
        ) : (
          <span className="text-meta text-muted">{books.length} cuốn</span>
        )}
      </div>
      <ul className="border-b-6 border-ink">
        {visible.map((b, i) => (
          <Spine
            key={b.id}
            book={b}
            index={i}
            collapsed={!!topic && topicOf(b) !== topic}
            onOpen={onOpen}
          />
        ))}
        {rest.length > 0 && (
          <Pile
            books={rest}
            topic={topic}
            label={limit ? `Mở thêm ${rest.length} cuốn cũ hơn` : `Mở kệ ${year}`}
            onExpand={() => setExpanded(true)}
          />
        )}
      </ul>
    </section>
  );
}
