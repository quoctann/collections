import type { ArticleListItem } from '@/shared/api/client';

export const TOPICS = { literature: 'Văn', tech: 'Kỹ', art: 'Nghệ' } as const;
export type Topic = keyof typeof TOPICS;
export const TOPIC_IDS = Object.keys(TOPICS) as Topic[];

export const GENRES = {
  essay: { topic: 'literature', name: 'Tản văn' },
  memoir: { topic: 'literature', name: 'Tự truyện' },
  critique: { topic: 'literature', name: 'Luận' },
  reportage: { topic: 'literature', name: 'Ký' },
  'dev-blog': { topic: 'tech', name: 'Blog dev' },
  science: { topic: 'tech', name: 'Khoa học' },
  photography: { topic: 'art', name: 'Nhiếp ảnh' },
  video: { topic: 'art', name: 'Video' },
  graphics: { topic: 'art', name: 'Đồ hoạ' },
  infographic: { topic: 'art', name: 'Infographic' },
} as const;
export type Genre = keyof typeof GENRES;
export const GENRE_IDS = Object.keys(GENRES) as Genre[];

export const LENGTHS = {
  short: 'Dưới 10 phút',
  medium: '10 đến 20 phút',
  long: 'Trên 20 phút',
} as const;
export type Length = keyof typeof LENGTHS;

/** One line of the index: enough to draw the shelf, search and filter without loading any article. */
export type Book = ArticleListItem;

export const topicOf = (book: Pick<Book, 'genre'>): Topic => GENRES[book.genre].topic;
/** Drop cap at the start of the article and of each chapter. Unset: literature has it, the rest does not. */
export const hasDropCap = (book: Pick<Book, 'genre'> & { dropCap?: boolean }) =>
  book.dropCap ?? topicOf(book) === 'literature';
export const genreName = (book: Pick<Book, 'genre'>) => GENRES[book.genre].name;
export const yearOf = (book: Book) => book.date.slice(0, 4);
export const formatDate = (book: Book) => book.date.split('-').reverse().join('.');
export const spineHeight = (minutes: number) => 40 + Math.round(Math.min(minutes, 38) * 2.9);

/** Spines sit slightly off-grid: [left offset %, width %]. */
const OFFSETS = [
  [0, 100],
  [3, 94],
  [0, 97],
  [1, 99],
  [4, 92],
  [0, 95],
  [2, 96],
  [0, 90],
] as const;

export const spineOffset = (index: number) => OFFSETS[index % OFFSETS.length];

export const lengthOf = (book: Pick<Book, 'minutes' | 'lengthLabel'>) =>
  book.lengthLabel || `${book.minutes} phút`;
