import { describe, expect, it } from 'vitest';
import { book } from '@/shared/test/fixtures';
import { filterBooks, groupByYear, parseFilters, serializeFilters } from './filters';

const none = parseFilters(new URLSearchParams());

const books = [
  book({
    id: '1',
    title: 'Nắng xiên khoai',
    genre: 'photography',
    minutes: 9,
    date: '2026-12-14',
    featured: true,
  }),
  book({ id: '2', title: 'Đọc chậm', genre: 'critique', minutes: 11, date: '2026-10-19' }),
  book({ id: '3', title: 'Căn gác của ngoại', genre: 'memoir', minutes: 26, date: '2025-09-01' }),
];

const ids = (change: Partial<typeof none>) =>
  filterBooks(books, { ...none, ...change }).map((b) => b.id);

describe('filterBooks', () => {
  it('ignores diacritics, both in what is typed and in titles', () => {
    expect(ids({ query: 'nang xien' })).toEqual(['1']);
    expect(ids({ query: 'ĐỌC' })).toEqual(['2']);
  });
  it('combines topic, genre, length, year and featured', () => {
    expect(ids({ topic: 'literature' })).toEqual(['2', '3']);
    expect(ids({ topic: 'literature', length: 'long' })).toEqual(['3']);
    expect(ids({ genre: 'critique', year: '2025' })).toEqual([]);
    expect(ids({ featured: true })).toEqual(['1']);
  });
  it('sorts by length without touching the original list', () => {
    expect(ids({ sort: 'longest' })).toEqual(['3', '2', '1']);
    expect(books.map((b) => b.id)).toEqual(['1', '2', '3']);
  });
});

describe('filters in the address', () => {
  it('survives a round trip', () => {
    const text =
      'q=n%E1%BA%AFng&topic=art&genre=photography&length=short&year=2026&featured=1&sort=longest';

    expect(serializeFilters(parseFilters(new URLSearchParams(text))).toString()).toBe(text);
  });
  it('ignores values that do not exist instead of breaking the shelf', () => {
    expect(parseFilters(new URLSearchParams('topic=x&genre=toString&length=9&sort=y'))).toEqual(
      none,
    );
  });
  it('drops the genre when it is outside the topic', () => {
    expect(serializeFilters({ ...none, topic: 'tech', genre: 'essay' }).toString()).toBe(
      'topic=tech',
    );
  });
});

it('groups books by year, keeping their order', () => {
  expect(groupByYear(books).map(([year, list]) => [year, list.length])).toEqual([
    ['2026', 2],
    ['2025', 1],
  ]);
});
