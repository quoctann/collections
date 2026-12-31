/** An article is stored as this tree (the JSON of the editor): what each block is, never how it looks. */
export interface ArticleNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ArticleNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

export const FIGURE_SIZES = { column: 'Vừa cột', full: 'Tràn ngang', side: 'Cạnh chữ' } as const;
export type FigureSize = keyof typeof FIGURE_SIZES;

const INLINE = new Set(['text', 'hardBreak', 'note']);

/** The words of a node, with each block inside it on its own line. */
export function plainText(node: ArticleNode): string {
  if (node.type === 'text') {
    return node.text ?? '';
  }

  if (node.type === 'hardBreak') {
    return ' ';
  }

  const children = node.content ?? [];

  return children.map(plainText).join(children.some((c) => INLINE.has(c.type)) ? '' : '\n');
}

/**
 * Vietnamese is counted in syllables, about 240 a minute.
 * The server counts too: api/contract/article.json keeps both in step.
 */
export const readingMinutes = (doc: ArticleNode) =>
  Math.max(1, Math.round((plainText(doc).match(/\S+/g)?.length ?? 0) / 240));

/**
 * Links and images come from stored content: only let through addresses that cannot run code.
 * Browsers drop control characters and read "\" as "/", which would hide another address.
 * Same rules as the server, checked by api/contract/article.json.
 */
export const safeLink = (href: unknown) =>
  typeof href === 'string' &&
  /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href) &&
  !/[\\\p{Cc}]/u.test(href)
    ? href
    : undefined;
/** Pictures always come from our own storage. */
export const safeImage = (src: unknown) =>
  typeof src === 'string' && /^\/media\/[\w-]+$/.test(src) ? src : undefined;
