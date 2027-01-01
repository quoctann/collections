import type { ArticleListItem } from '@/shared/api/client';

/** One line of the index: enough to draw the shelf, search and filter without loading any article. */
export type Book = ArticleListItem;

export const yearOf = (book: Book) => book.date.slice(0, 4);
export const formatDate = (book: Book) => book.date.split('-').reverse().join('.');

export const lengthOf = (book: Pick<Book, 'minutes' | 'lengthLabel'>) =>
  book.lengthLabel || `${book.minutes} phút`;
