import type { ArticleStatus } from '@/shared/api/client';

export const STATUSES: Record<ArticleStatus, string> = {
  published: 'Hiện',
  draft: 'Nháp',
  hidden: 'Ẩn',
};
