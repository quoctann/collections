import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';
import { topicOf } from '@/shared/domain/genres';
import type { Book } from '@/shared/domain/books';

const EASE = 'cubic-bezier(.3,.7,.2,1)';
const FLIPPED = 'rotateY(-92deg)';

const boxOf = (el: Element) => {
  const r = el.getBoundingClientRect();

  return { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` };
};

const fullBox = () => ({
  left: '0px',
  top: '0px',
  width: `${innerWidth}px`,
  height: `${innerHeight}px`,
});

const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The spine grows into a cover, then the cover flips open onto the page. Closing plays it backwards. */
export function useBookOpening() {
  const [book, setBook] = useState<Book | null>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const originId = useRef<string | null>(null);

  const spineOf = (id: string | null) =>
    document.querySelector<HTMLElement>(`[data-spine="${id}"]`);

  const play = (frames: Keyframe[], options: KeyframeAnimationOptions) =>
    coverRef.current!.animate(frames, { fill: 'forwards', ...options }).finished;

  async function open(next: Book, spine: Element, showPage: () => void) {
    if (book) {
      return;
    }

    originId.current = next.id;

    if (prefersStill()) {
      return showPage();
    }

    flushSync(() => setBook(next));
    await play([boxOf(spine), fullBox()], { duration: 340, easing: EASE });
    flushSync(showPage);
    await play([{ transform: 'rotateY(0)' }, { transform: FLIPPED }], {
      duration: 460,
      delay: 90,
      easing: 'cubic-bezier(.5,0,.3,1)',
    });
    setBook(null);
  }

  async function close(current: Book, showShelf: () => void) {
    if (book) {
      return;
    }

    const spine = originId.current === null ? null : spineOf(current.id);

    if (!spine || prefersStill()) {
      flushSync(showShelf);
    } else {
      flushSync(() => setBook(current));
      Object.assign(coverRef.current!.style, fullBox());
      await play([{ transform: FLIPPED }, { transform: 'rotateY(0)' }], {
        duration: 280,
        easing: 'ease-out',
      });
      flushSync(showShelf);
      await play([fullBox(), boxOf(spine)], { duration: 280, easing: EASE });
      setBook(null);
    }

    spineOf(current.id)?.focus({ preventScroll: true });
  }

  const cover = book && (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20 perspective-[1400px]">
      <div
        ref={coverRef}
        data-topic={topicOf(book)}
        className={`absolute origin-left overflow-hidden rounded-2 ${book.featured ? 'plain-title bg-cover text-on-cover' : 'bg-cloth text-ink'}`}
      >
        <div className="absolute top-20 left-1/2 w-screen max-w-[660px] -translate-x-1/2 px-5 text-title text-balance">
          <MarkedTitle>{book.title}</MarkedTitle>
        </div>
      </div>
    </div>
  );

  return { open, close, cover };
}
