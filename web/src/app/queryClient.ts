import { QueryClient } from '@tanstack/react-query';
import { articleQuery } from '@/shared/api/articles';
import { isApiError, onUnauthorized, type Article } from '@/shared/api/client';
import { sessionQuery } from '@/shared/api/session';

export function createQueryClient(initialArticle?: Article) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        // Try even when the browser says offline: waiting silently would hide the "no network" screens
        networkMode: 'always',
        retry: (count, error) => count < 1 && !(isApiError(error) && error.status < 500),
        retryDelay: 500,
      },
      mutations: { networkMode: 'always' },
    },
  });

  if (initialArticle) {
    client.setQueryData(articleQuery(initialArticle.slug).queryKey, initialArticle);
  }

  // The session ran out in the middle of something: RequireAuth sees it and leads to the login page
  onUnauthorized(() => client.setQueryData(sessionQuery.queryKey, null));

  return client;
}
