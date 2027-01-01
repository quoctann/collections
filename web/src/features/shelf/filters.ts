import { genreName, GENRES, TOPICS, topicOf, type Genre, type Topic } from '@/shared/domain/genres';
import { yearOf, type Book } from '@/shared/domain/books';
import { stripDiacritics, toTerms } from '@/shared/lib/text';

export const LENGTHS = {
  short: 'Dưới 10 phút',
  medium: '10 đến 20 phút',
  long: 'Trên 20 phút',
} as const;
export type Length = keyof typeof LENGTHS;

export interface Filters {
  query: string;
  topic: Topic | '';
  genre: Genre | '';
  length: Length | '';
  year: string;
  featured: boolean;
  sort: 'newest' | 'longest';
}

const oneOf = <K extends string>(values: Record<K, unknown>, value: string | null) =>
  value !== null && Object.hasOwn(values, value) ? (value as K) : '';

export const parseFilters = (params: URLSearchParams): Filters => ({
  query: params.get('q') ?? '',
  topic: oneOf(TOPICS, params.get('topic')),
  genre: oneOf(GENRES, params.get('genre')),
  length: oneOf(LENGTHS, params.get('length')),
  year: params.get('year') ?? '',
  featured: params.get('featured') === '1',
  sort: params.get('sort') === 'longest' ? 'longest' : 'newest',
});

export function serializeFilters(f: Filters): URLSearchParams {
  const out = new URLSearchParams();

  if (f.query) {
    out.set('q', f.query);
  }

  if (f.topic) {
    out.set('topic', f.topic);
  }

  if (f.genre && (!f.topic || GENRES[f.genre].topic === f.topic)) {
    out.set('genre', f.genre);
  }

  if (f.length) {
    out.set('length', f.length);
  }

  if (f.year) {
    out.set('year', f.year);
  }

  if (f.featured) {
    out.set('featured', '1');
  }

  if (f.sort === 'longest') {
    out.set('sort', 'longest');
  }

  return out;
}

function matchesLength(minutes: number, length: Length) {
  switch (length) {
    case 'short':
      return minutes < 10;
    case 'medium':
      return minutes >= 10 && minutes <= 20;
    case 'long':
      return minutes > 20;
  }
}

export function filterBooks(books: Book[], f: Filters): Book[] {
  const terms = toTerms(f.query);

  const found = books.filter((b) => {
    if (f.topic && topicOf(b) !== f.topic) {
      return false;
    }

    if (f.genre && b.genre !== f.genre) {
      return false;
    }

    if (f.length && !matchesLength(b.minutes, f.length)) {
      return false;
    }

    if (f.year && yearOf(b) !== f.year) {
      return false;
    }

    if (f.featured && !b.featured) {
      return false;
    }

    const haystack = stripDiacritics(
      [b.title, genreName(b), TOPICS[topicOf(b)], yearOf(b)].join(' '),
    );

    return terms.every((t) => haystack.includes(t));
  });

  return f.sort === 'longest' ? found.sort((a, b) => b.minutes - a.minutes) : found;
}

export function groupByYear(books: Book[]): [string, Book[]][] {
  const shelves = new Map<string, Book[]>();

  for (const b of books) {
    shelves.set(yearOf(b), [...(shelves.get(yearOf(b)) ?? []), b]);
  }

  return [...shelves];
}
