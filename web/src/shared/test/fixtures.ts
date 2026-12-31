import type { AdminArticle, Article, ArticleListItem } from '@/shared/api/client';
import type { ArticleNode } from '@/shared/article/types';

export const paragraph = (text: string): ArticleNode => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});
export const heading = (text: string): ArticleNode => ({
  type: 'heading',
  attrs: { level: 2 },
  content: [{ type: 'text', text }],
});
export const doc = (...content: ArticleNode[]): ArticleNode => ({ type: 'doc', content });

export const book = (patch: Partial<ArticleListItem> = {}): ArticleListItem => ({
  id: '01900000-0000-7000-8000-000000000001',
  slug: 'nang-xien-khoai',
  title: 'Nắng xiên khoai',
  genre: 'photography',
  minutes: 9,
  date: '2026-12-14',
  featured: false,
  ...patch,
});

export const article = (patch: Partial<Article> = {}): Article => ({
  ...book(),
  summary: '',
  body: doc(paragraph('Chiều xuống chậm.')),
  ...patch,
});

export const adminArticle = (patch: Partial<AdminArticle> = {}): AdminArticle => ({
  id: '01900000-0000-7000-8000-000000000001',
  status: 'draft',
  hasUnpublishedChanges: true,
  ...patch,
  draft: {
    title: 'Mưa giữa phố',
    genre: 'essay',
    featured: false,
    summary: '',
    minutes: 1,
    body: doc(paragraph('Mưa xuống.')),
    updatedAt: '2026-12-29T01:02:03.123456Z',
    ...patch.draft,
  },
});
