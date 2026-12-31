import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router';
import {
  genreName,
  lengthOf,
  spineHeight,
  spineOffset,
  topicOf,
  TOPICS,
  type Book,
} from '@/shared/lib/books';
import { useBookmarks } from '@/shared/lib/bookmarks';
import { MarkedTitle } from './MarkedTitle';
import { TopicIcon } from './TopicIcon';

export type OpenBook = (book: Book, spine: Element) => void;

/** What the shelf gives the page of an open book. */
export interface ReaderContext {
  onOpen: OpenBook;
  onClose: (book: Book) => void;
}

interface Props {
  book: Book;
  index: number;
  query?: string;
  /** Outside the selected topic: squeezed to a strip instead of disappearing. */
  collapsed?: boolean;
  /** Edge to edge, without the off-grid offset. */
  flush?: boolean;
  onOpen: OpenBook;
}

export function Spine({ book, index, query, collapsed = false, flush = false, onOpen }: Props) {
  const { search } = useLocation();
  const progress = useBookmarks()[book.id];
  const topic = topicOf(book);
  const [offset, width] = flush ? [0, 100] : spineOffset(index);
  const length = lengthOf(book);
  const remaining = progress ? `, còn ${Math.ceil(book.minutes * (1 - progress))} phút` : '';

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    onOpen(book, event.currentTarget);
  }

  return (
    <li
      data-topic={topic}
      className="mt-0.5 flex transition-[min-height] duration-300 motion-reduce:transition-none"
      style={{
        // A long title in a narrow column makes the spine taller instead of being cut
        minHeight: collapsed ? 9 : spineHeight(book.minutes),
        marginLeft: `${offset}%`,
        width: `${width}%`,
      }}
    >
      <Link
        to={{ pathname: `/${book.slug}`, search }}
        onClick={handleClick}
        data-spine={book.id}
        aria-label={`${book.title}. ${TOPICS[topic]}, ${genreName(book).toLowerCase()}, ${length}${remaining}`}
        className={`flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden rounded-2 px-3 ${collapsed ? '' : 'py-1.5'} ${
          book.featured ? 'plain-title bg-cover text-on-cover' : 'bg-cloth text-ink'
        }`}
      >
        {!collapsed && (
          <>
            <TopicIcon topic={topic} className={book.featured ? '' : 'text-mark'} />
            <span
              className={`min-w-0 flex-1 text-balance ${book.minutes >= 14 ? 'text-spine-lg lg:text-spine-md' : 'text-spine-md'}`}
            >
              <MarkedTitle query={query}>{book.title}</MarkedTitle>
            </span>
            {!!progress && (
              <span
                aria-hidden
                className="h-[min(70%,44px)] w-2.5 flex-none self-start bg-current [clip-path:polygon(0_0,100%_0,100%_100%,50%_calc(100%-6px),0_100%)]"
              />
            )}
            <span className="text-meta whitespace-nowrap">{length}</span>
          </>
        )}
      </Link>
    </li>
  );
}
