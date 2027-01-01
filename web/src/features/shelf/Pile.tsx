import { spineOffset } from '@/shared/ui/spineShape';
import { topicOf, type Topic } from '@/shared/domain/genres';
import type { Book } from '@/shared/domain/books';

/** Older books squeezed into strips, one strip per book. The whole pile is a single button. */
export function Pile({
  books,
  topic,
  label,
  onExpand,
}: {
  books: Book[];
  topic: Topic | '';
  label: string;
  onExpand: () => void;
}) {
  return (
    <li>
      <button onClick={onExpand} className="block w-full text-left text-meta">
        <span className="block pt-2 pb-2.5 underline underline-offset-4">{label}</span>
        <span aria-hidden className="grid gap-px">
          {books.map((b, i) => {
            const [offset, width] = spineOffset(i + 3);

            return (
              <i
                key={b.id}
                data-topic={topicOf(b)}
                className={`block ${b.featured ? 'bg-cover' : 'bg-cloth'} ${topic && topicOf(b) !== topic ? 'opacity-15' : ''}`}
                style={{
                  height: Math.max(3, Math.round(b.minutes / 3)),
                  marginLeft: `${offset}%`,
                  width: `${width}%`,
                }}
              />
            );
          })}
        </span>
      </button>
    </li>
  );
}
