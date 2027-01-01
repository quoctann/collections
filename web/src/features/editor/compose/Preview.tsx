import { useEffect, useRef } from 'react';
import { ArticleBody } from '@/shared/article/ArticleBody';
import { genreName, hasDropCap, topicOf, TOPICS } from '@/shared/domain/genres';
import { lengthOf } from '@/shared/domain/books';
import { formatDay } from '@/shared/lib/dates';
import { useTextSize } from '@/shared/lib/textSize';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';
import { Signature } from '@/shared/ui/Signature';
import { TopicIcon } from '@/shared/ui/TopicIcon';
import type { DraftContent } from '@/features/editor/api';

/** The article exactly as readers get it: same component, same stylesheet. */
export function Preview({
  content,
  publishedAt,
  minutes,
  onClose,
}: {
  content: DraftContent;
  publishedAt?: string;
  minutes: number;
  onClose: () => void;
}) {
  const topic = topicOf(content);
  const ref = useRef<HTMLDialogElement>(null);
  const nextSize = useTextSize((s) => s.next);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label="Xem thử"
      onClose={onClose}
      data-topic={topic}
      className="m-0 h-full max-h-none w-full max-w-none bg-ground text-ink"
    >
      <div className="sticky top-0 z-1 flex min-h-15 items-center justify-between bg-ground px-5 text-meta lg:px-8">
        <button onClick={onClose} className="min-h-11 underline underline-offset-4">
          Viết tiếp
        </button>
        <span className="flex items-center gap-2 text-muted">
          <TopicIcon topic={topic} className="text-mark" />
          {TOPICS[topic]}, {lengthOf({ minutes, lengthLabel: content.lengthLabel })}
        </span>
        <button onClick={nextSize} aria-label="Đổi cỡ chữ" className="min-h-11 min-w-11 text-right">
          Aa
        </button>
      </div>
      <article className="mx-auto max-w-[660px] px-5 pt-5 pb-[72px]">
        <h1 className="text-title text-balance lg:text-[52px]">
          <MarkedTitle>{content.title.trim() || 'Chưa có tựa'}</MarkedTitle>
        </h1>
        <p className="mt-3 mb-8 text-meta text-muted">
          {genreName(content)} · {formatDay(publishedAt ?? new Date())}
        </p>
        <ArticleBody doc={content.body} dropCap={hasDropCap(content)} />
        <Signature className="mt-9 w-[34px] text-mark" />
      </article>
    </dialog>
  );
}
