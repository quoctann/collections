import { queryOptions } from '@tanstack/react-query';
import { api, unwrap, type ArticleStatus, type SaveDraftRequest } from '@/shared/api/client';
import type { ArticleNode } from '@/shared/article/types';
import { whenSettled } from './draftSaver';

export const STATUSES: Record<ArticleStatus, string> = {
  published: 'Hiện',
  draft: 'Nháp',
  hidden: 'Ẩn',
};

/** What the writer edits. The version travels separately, in the saver. */
export type DraftContent = Omit<SaveDraftRequest, 'updatedAt' | 'body'> & { body: ArticleNode };

export const adminListQuery = queryOptions({
  queryKey: ['admin', 'articles'],
  queryFn: () => unwrap(api.GET('/admin/articles')),
});

/** Always read fresh: an old copy would start the editor on an old version. */
export const adminArticleQuery = (id: string) =>
  queryOptions({
    queryKey: ['admin', 'article', id],
    queryFn: async () => {
      await whenSettled(id);

      return fetchArticle(id);
    },
    staleTime: Infinity,
    gcTime: 0,
  });

const path = (id: string) => ({ params: { path: { id } } });

export const fetchArticle = (id: string) => unwrap(api.GET('/admin/articles/{id}', path(id)));
export const createArticle = () => unwrap(api.POST('/admin/articles'));
export const saveDraft = (id: string, content: DraftContent, updatedAt: string) =>
  unwrap(api.PUT('/admin/articles/{id}/draft', { ...path(id), body: { ...content, updatedAt } }));
export const publishArticle = (id: string, updatedAt: string, slug?: string) =>
  unwrap(
    api.POST('/admin/articles/{id}/publish', {
      ...path(id),
      body: { updatedAt, ...(slug ? { slug } : {}) },
    }),
  );
export const setVisibility = (id: string, visible: boolean) =>
  unwrap(api.PUT('/admin/articles/{id}/visibility', { ...path(id), body: { visible } }));
