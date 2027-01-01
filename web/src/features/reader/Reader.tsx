import { useMemo, useState } from 'react';
import type { Article } from '@/shared/api/client';
import { ArticleBody } from '@/shared/article/ArticleBody';
import { splitChapters } from '@/shared/article/chapters';
import { formatDate, type Book } from '@/shared/domain/books';
import { genreName, hasDropCap, topicOf, TOPICS } from '@/shared/domain/genres';
import { usePageTitle } from '@/shared/lib/site';
import { useTextSize } from '@/shared/lib/textSize';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';
import { Signature } from '@/shared/ui/Signature';
import { Spine } from '@/shared/ui/Spine';
import { useReaderContext } from '@/shared/lib/readerContext';
import { TopicIcon } from '@/shared/ui/TopicIcon';
import { ChapterSheet } from './ChapterSheet';
import { ProgressBar } from './ProgressBar';
import { useReadingProgress } from './useReadingProgress';

/** The next newer and older books, or two older ones for the newest. */
function neighboursOf(article: Article, books: Book[]) {
  const index = books.findIndex((b) => b.id === article.id);

  if (index < 0) {
    return [];
  }

  return [books[index - 1], books[index + 1], books[index + 2]].filter(Boolean).slice(0, 2);
}

export function Reader({ article, books }: { article: Article; books: Book[] }) {
  const { onOpen, onClose } = useReaderContext();
  const [showsChapters, setShowsChapters] = useState(false);
  const nextSize = useTextSize((s) => s.next);
  const topic = topicOf(article);
  const { chapters } = useMemo(() => splitChapters(article.body), [article.body]);
  const hasChapters = chapters.length > 0;

  const { scroller, handleScroll, progress, showsBar, chapter, ticks, goToChapter } =
    useReadingProgress(article.id, hasChapters);

  const neighbours = neighboursOf(article, books);

  usePageTitle(article.title);

  return (
    <div data-topic={topic} className="fixed inset-0 z-10 bg-ground">
      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label={article.title}
        onScroll={handleScroll}
        className="relative h-full overflow-x-hidden overflow-y-auto focus-visible:-outline-offset-4"
      >
        <div
          className={`sticky top-0 z-1 flex min-h-15 items-center justify-between bg-ground px-5 text-meta transition-transform duration-200 focus-within:translate-y-0 motion-reduce:transition-none lg:px-8 ${showsBar ? '' : '-translate-y-full'}`}
        >
          <button
            type="button"
            onClick={() => onClose(article)}
            aria-label="Về kệ sách"
            className="flex min-h-11 items-center gap-2"
          >
            <TopicIcon topic={topic} className="text-mark" />
            {TOPICS[topic]}
          </button>
          <button
            type="button"
            onClick={nextSize}
            aria-label="Đổi cỡ chữ"
            className="min-h-11 min-w-11 text-right"
          >
            Aa
          </button>
        </div>
        <article className="mx-auto max-w-[660px] px-5 pt-5 pb-[72px]">
          <h1 className="text-title text-balance lg:text-[52px]">
            <MarkedTitle>{article.title}</MarkedTitle>
          </h1>
          <p className="mt-3 mb-8 text-meta text-muted">
            {genreName(article)} · {formatDate(article)}
          </p>
          <ArticleBody doc={article.body} dropCap={hasDropCap(article)} />
          <Signature className="mt-9 w-[34px] text-mark" />
        </article>
        {neighbours.length > 0 && (
          <nav aria-label="Cuốn kế bên" className="bg-shelf pt-7 pb-[84px]">
            <div className="mx-auto max-w-[660px] px-5">
              <p className="mb-3 text-meta text-muted">Cuốn kế bên</p>
              <ul className="border-b-6 border-ink">
                {neighbours.map((b, i) => (
                  <Spine key={b.id} book={b} index={i} flush onOpen={onOpen} />
                ))}
              </ul>
            </div>
          </nav>
        )}
      </div>
      <ProgressBar
        topic={topic}
        progress={progress}
        minutes={article.minutes}
        chapter={chapter}
        chapterCount={chapters.length}
        ticks={ticks}
        onOpenChapters={() => setShowsChapters(true)}
      />
      {hasChapters && (
        <ChapterSheet
          open={showsChapters}
          chapters={chapters}
          current={chapter}
          onClose={() => setShowsChapters(false)}
          onGo={goToChapter}
        />
      )}
    </div>
  );
}
