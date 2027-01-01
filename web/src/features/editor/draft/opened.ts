import type { AdminArticle } from '@/shared/api/client';
import type { ArticleNode } from '@/shared/article/types';
import type { DraftContent } from '@/features/editor/api';
import { readBackup } from './draftSaver';

export interface Opened {
  article: AdminArticle;
  content: DraftContent;
  /** The version the content was written on. */
  updatedAt: string;
  /** The content comes from this device and has not reached the server. */
  isUnsaved: boolean;
}

/** What the editor starts from. */
export function openArticle(article: AdminArticle): Opened {
  // Text left on this device wins: if the server moved on meanwhile, saving it reports a conflict
  const backup = readBackup<DraftContent>(article.id);

  if (backup) {
    return { article, ...backup, isUnsaved: true };
  }

  const { title, genre, featured, dropCap, summary, coverMediaId, lengthLabel, body, updatedAt } =
    article.draft;

  const blocks = body.content?.length ? body.content : [{ type: 'paragraph' }];

  return {
    article,
    content: {
      title,
      genre,
      featured,
      dropCap,
      summary,
      coverMediaId,
      lengthLabel,
      body: { ...body, content: blocks } as ArticleNode,
    },
    updatedAt,
    isUnsaved: false,
  };
}
