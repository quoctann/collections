import type { Article } from './client';

/** The article Go puts in the page, so a shared link opens without a second request. */
export function readInitialArticle(page: Document): Article | undefined {
  const text = page.getElementById('initial-data')?.textContent;

  if (!text) {
    return undefined;
  }

  try {
    return (JSON.parse(text) as { article?: Article }).article;
  } catch {
    return undefined;
  }
}
