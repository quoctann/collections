import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from './client';

const FRESH_FOR = 5 * 60_000;

/** The light index of the whole library: loaded once, searched and filtered in the browser. */
export const articleListQuery = queryOptions({
  queryKey: ['articles'],
  queryFn: () => unwrap(api.GET('/articles')),
  staleTime: FRESH_FOR,
});

export const articleQuery = (slug: string) =>
  queryOptions({
    queryKey: ['articles', slug],
    queryFn: () => unwrap(api.GET('/articles/{slug}', { params: { path: { slug } } })),
    staleTime: FRESH_FOR,
  });
