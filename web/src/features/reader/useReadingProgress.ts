import { useEffect, useRef, useState } from 'react';
import { getBookmark, saveBookmark } from '@/shared/lib/bookmarks';

const headingsIn = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[data-chapter]')];

/** Follows the scroll of an open article, and remembers the furthest place on this device. */
export function useReadingProgress(articleId: string, hasChapters: boolean) {
  const scroller = useRef<HTMLDivElement>(null);
  const furthest = useRef(getBookmark(articleId));
  const lastTop = useRef(0);
  const [progress, setProgress] = useState(0);
  const [showsBar, setShowsBar] = useState(true);
  const [chapter, setChapter] = useState(0);
  /** Where each chapter after the first starts, 0..1. */
  const [ticks, setTicks] = useState<number[]>([]);

  useEffect(() => {
    const el = scroller.current!;

    // Focus is for the arrow keys: nobody moved it here, so do not draw a frame around the page
    el.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    el.scrollTop = getBookmark(articleId) * (el.scrollHeight - el.clientHeight);
  }, [articleId]);

  // Pictures, fonts and the Aa button move the chapters
  useEffect(() => {
    const el = scroller.current!;

    if (!hasChapters || typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(() =>
      setTicks(
        headingsIn(el)
          .slice(1)
          .map((h) => h.offsetTop / el.scrollHeight),
      ),
    );

    observer.observe(el.querySelector('article')!);

    return () => observer.disconnect();
  }, [hasChapters]);

  function handleScroll() {
    const el = scroller.current!;
    const range = Math.max(1, el.scrollHeight - el.clientHeight);
    const next = Math.min(1, el.scrollTop / range);

    setProgress(next);
    furthest.current = Math.max(furthest.current, next);
    saveBookmark(articleId, furthest.current);
    setShowsBar(el.scrollTop < 60 || el.scrollTop < lastTop.current);
    lastTop.current = el.scrollTop;

    if (!hasChapters) {
      return;
    }

    const starts = headingsIn(el).map((h) => h.offsetTop);

    setChapter(
      next > 0.995
        ? starts.length - 1
        : Math.max(
            0,
            starts.findLastIndex((top) => el.scrollTop + 140 >= top),
          ),
    );
  }

  function goToChapter(index: number) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    headingsIn(scroller.current!)[index].scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  }

  return { scroller, handleScroll, progress, showsBar, chapter, ticks, goToChapter };
}
