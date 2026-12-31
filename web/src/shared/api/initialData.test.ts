import { expect, it } from 'vitest';
import { article } from '@/shared/test/fixtures';
import { readInitialArticle } from './initialData';

const page = (json: string) =>
  new DOMParser().parseFromString(
    `<script type="application/json" id="initial-data">${json}</script>`,
    'text/html',
  );

it('reads the article the server put in the page', () => {
  expect(readInitialArticle(page(JSON.stringify({ article: article() })))).toEqual(article());
});
it('finds nothing on a page without data or with broken data', () => {
  expect(readInitialArticle(page('{oops'))).toBeUndefined();
  expect(readInitialArticle(page('{}'))).toBeUndefined();
  expect(readInitialArticle(new DOMParser().parseFromString('', 'text/html'))).toBeUndefined();
});
