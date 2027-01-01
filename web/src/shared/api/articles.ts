import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from './client';
import { ARTICLES_KEY } from './keys';

const FRESH_FOR = 5 * 60_000;

/** The light index of the whole library: loaded once, searched and filtered in the browser. */
export const articleListQuery = queryOptions({
  queryKey: ARTICLES_KEY,
  queryFn: () => unwrap(api.GET('/articles')),
  staleTime: FRESH_FOR,
});

export const articleQuery = (slug: string) =>
  queryOptions({
    queryKey: [...ARTICLES_KEY, slug],
    queryFn: () => unwrap(api.GET('/articles/{slug}', { params: { path: { slug } } })),
    staleTime: FRESH_FOR,
  });
