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
};
export const routesContract = read('routes.json') as { pages: string[] };
