import type { ArticleNode } from '@/shared/article/types';

/** The server refuses attributes it does not know, and editor extensions add some of their own. */
const STORED: Record<string, string[]> = {
  heading: ['level'],
  figure: ['src', 'alt', 'size', 'width', 'height'],
  note: ['text'],
  codeBlock: ['language'],
  orderedList: ['start'],
  tableHeader: ['colspan', 'rowspan'],
  tableCell: ['colspan', 'rowspan'],
  link: ['href'],
};

function storedAttrs({ type, attrs }: { type: string; attrs?: Record<string, unknown> }) {
  const kept = (STORED[type] ?? []).flatMap((name) =>
    attrs?.[name] == null ? [] : [[name, attrs[name]]],
  );

  return kept.length ? { attrs: Object.fromEntries(kept) as Record<string, unknown> } : {};
}

export const toStoredDoc = (node: ArticleNode): ArticleNode => ({
  type: node.type,
  ...storedAttrs(node),
  ...(node.text === undefined ? {} : { text: node.text }),
  ...(node.marks
    ? { marks: node.marks.map((mark) => ({ type: mark.type, ...storedAttrs(mark) })) }
    : {}),
  ...(node.content ? { content: node.content.map(toStoredDoc) } : {}),
});
