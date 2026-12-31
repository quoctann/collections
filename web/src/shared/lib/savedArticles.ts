import type { Article } from '@/shared/api/client';

/** Articles opened before stay readable without a network. */
const KEY = 'saved-articles';
const LIMIT = 20;

export function savedArticles(): Article[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');

    return Array.isArray(saved) ? (saved as Article[]) : [];
  } catch {
    return [];
  }
}

function write(articles: Article[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(articles));
  } catch {
    // Full or blocked storage: this only costs reading offline
  }
}

export const saveArticle = (article: Article) =>
  write([article, ...savedArticles().filter((a) => a.id !== article.id)].slice(0, LIMIT));

/** The article is gone from the shelf, so it must be gone from here too. */
export const forgetArticle = (slug: string) =>
  write(savedArticles().filter((a) => a.slug !== slug));
