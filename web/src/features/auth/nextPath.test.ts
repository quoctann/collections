import { expect, it } from 'vitest';
import { nextPath } from './nextPath';

it.each([
  ['/write/abc?x=1', '/write/abc?x=1'],
  [null, '/write'],
  ['https://evil.vn', '/write'],
  ['//evil.vn', '/write'],
  ['/\\evil.vn', '/write'],
  ['/\t/evil.vn', '/write'],
  ['javascript:alert(1)', '/write'],
  ['/login?next=/login', '/write'],
])('after signing in, next=%s leads to %s', (next, expected) => {
  expect(nextPath(next)).toBe(expected);
});
