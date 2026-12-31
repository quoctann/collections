import { memo, useMemo } from 'react';
import { useTextSizeClass } from '@/shared/lib/textSize';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';
import { Article, countNotes } from './Article';
import { splitChapters } from './chapters';
import type { ArticleNode } from './types';

/**
 * The whole text the way readers get it. Chapter headings carry `data-chapter`.
 * Memoised: the page around it renders on every scroll.
 */
export const ArticleBody = memo(function ArticleBody({
  doc,
  dropCap,
}: {
  doc: ArticleNode;
  dropCap: boolean;
}) {
  const { intro, chapters } = useMemo(() => splitChapters(doc), [doc]);

  const notesBefore = (index: number) =>
    1 +
    countNotes(intro?.content) +
    countNotes(chapters.slice(0, index).flatMap((c) => c.doc.content ?? []));

  return (
    <div className="font-serif text-body lg:text-[20px]">
      <div className={useTextSizeClass()}>
        {intro && <Article doc={intro} dropCap={dropCap} />}
        {chapters.map((chapter, i) => (
          <section key={i}>
            <h2
              data-chapter={i}
              className={`mb-3 scroll-mt-16 font-sans text-heading text-balance ${i || intro ? 'mt-12' : ''}`}
            >
              <MarkedTitle>{chapter.title}</MarkedTitle>
            </h2>
            <Article
              doc={chapter.doc}
              dropCap={dropCap}
              headingLevel={3}
              firstNote={notesBefore(i)}
            />
          </section>
        ))}
      </div>
    </div>
  );
});
