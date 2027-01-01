import { queryOptions } from '@tanstack/react-query';
import { fetchArticle } from '@/features/editor/api';
import { ADMIN_KEY } from '@/shared/api/keys';
import { whenSettled } from './draftSaver';

/**
 * Always read fresh: an old copy would start the editor on an old version. An editor that was just
 * closed may still be saving, so this waits for it.
 */
export const adminArticleQuery = (id: string) =>
  queryOptions({
    queryKey: [...ADMIN_KEY, 'article', id],
    queryFn: async () => {
      await whenSettled(id);

      return fetchArticle(id);
    },
    staleTime: Infinity,
    gcTime: 0,
  });
