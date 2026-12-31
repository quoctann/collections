import { expect, it, vi } from 'vitest';
import { getBookmark, saveBookmark } from './bookmarks';

it('does not write again while the reader stays at about the same place', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem');

  for (const progress of [0.3, 0.3001, 0.3002]) {
    saveBookmark('a', progress);
  }

  expect(write).toHaveBeenCalledTimes(1);
  saveBookmark('a', 0.4);
  expect(write).toHaveBeenCalledTimes(2);
  expect(getBookmark('a')).toBe(0.4);
});

it('forgets a book that was only opened, or read to the end', () => {
  saveBookmark('b', 0.5);
  saveBookmark('b', 0.99);
  expect(getBookmark('b')).toBe(0);
});
