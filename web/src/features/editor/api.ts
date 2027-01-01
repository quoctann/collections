import { queryOptions } from '@tanstack/react-query';
import { api, unwrap, type SaveDraftRequest } from '@/shared/api/client';
import { ADMIN_KEY } from '@/shared/api/keys';
import type { ArticleNode } from '@/shared/article/types';

/** What the writer edits. The version travels separately, in the saver. */
export type DraftContent = Omit<SaveDraftRequest, 'updatedAt' | 'body'> & { body: ArticleNode };

export const adminListQuery = queryOptions({
  queryKey: [...ADMIN_KEY, 'articles'],
  queryFn: () => unwrap(api.GET('/admin/articles')),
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
