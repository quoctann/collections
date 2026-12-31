import { plainText, readingMinutes, type ArticleNode } from './types';

/** From this many headings on, an article is read in chapters. */
const CHAPTERS_FROM = 3;

export interface Chapter {
  title: string;
  minutes: number;
  doc: ArticleNode;
}

export interface ArticleParts {
  /** Text before the first chapter, or the whole article when it has no chapters. */
  intro: ArticleNode | null;
  chapters: Chapter[];
}

export function splitChapters(doc: ArticleNode): ArticleParts {
  const blocks = doc.content ?? [];
  const starts = blocks.flatMap((block, i) => (block.type === 'heading' ? [i] : []));

  if (starts.length < CHAPTERS_FROM) {
    return { intro: doc, chapters: [] };
  }

  return {
    intro: starts[0] ? { ...doc, content: blocks.slice(0, starts[0]) } : null,
    chapters: starts.map((start, i) => {
      const chapter = { ...doc, content: blocks.slice(start + 1, starts[i + 1]) };

      return { title: plainText(blocks[start]), minutes: readingMinutes(chapter), doc: chapter };
    }),
  };
}
