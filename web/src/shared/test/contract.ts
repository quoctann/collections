import { readFileSync } from 'node:fs';
import type { ArticleNode } from '@/shared/article/types';

/** Cases the server is tested with too, so the two sides cannot drift apart. */
const read = (name: string) =>
  JSON.parse(readFileSync(`../api/contract/${name}`, 'utf8')) as unknown;

interface Addresses {
  allowed: string[];
  refused: string[];
}

export const articleContract = read('article.json') as {
  readingMinutes: { name: string; minutes: number; body: ArticleNode }[];
  links: Addresses;
  images: Addresses;
  /** Every block and mark there is, the way the web app sends it. */
  blocks: { name: string; body: ArticleNode }[];
};
export const routesContract = read('routes.json') as { pages: string[] };
