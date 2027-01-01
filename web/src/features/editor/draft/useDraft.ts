import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { AdminArticle } from '@/shared/api/client';
import { ARTICLES_KEY } from '@/shared/api/keys';
import { toStoredDoc } from '@/features/editor/draft/storedDoc';
import {
  adminListQuery,
  fetchArticle,
  publishArticle,
  saveDraft,
  setVisibility,
  type DraftContent,
} from '@/features/editor/api';
import { createDraftSaver, type SaveState } from './draftSaver';
import type { Opened } from './opened';

const stored = (content: DraftContent): DraftContent => ({
  ...content,
  title: content.title.trim(),
  summary: content.summary.trim(),
  lengthLabel: content.lengthLabel?.trim() || undefined,
  body: toStoredDoc(content.body),
});

/** The draft being written, its saving, and what can be done with it. */
export function useDraft({
  article: initial,
  content: initialContent,
  updatedAt,
  isUnsaved,
}: Opened) {
  const client = useQueryClient();
  const [content, setContent] = useState(initialContent);
  const [article, setArticle] = useState(initial);

  const [saving, setSaving] = useState<{ state: SaveState; error?: unknown }>({
    state: isUnsaved ? 'saving' : 'saved',
  });

  const [saver] = useState(() =>
    createDraftSaver<DraftContent>({
      id: initial.id,
      updatedAt,
      onState: (state, error) => setSaving({ state, error }),
      save: async (next, version) => {
        const saved = await saveDraft(initial.id, stored(next), version);

        setArticle(saved);

        return saved.draft.updatedAt;
      },
    }),
  );

  useEffect(() => {
    saver.start();

    if (isUnsaved) {
      saver.change(initialContent);
    }

    // Leaving the app on a phone rarely fires anything else
    const leave = () => {
      if (document.visibilityState === 'hidden') {
        void saver.flush().catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', leave);

    return () => {
      document.removeEventListener('visibilitychange', leave);
      saver.stop();
      void client.invalidateQueries({ queryKey: adminListQuery.queryKey });
    };
  }, [client, saver, isUnsaved, initialContent]);

  // The saver takes each new version after React has it
  const last = useRef(initialContent);

  useEffect(() => {
    if (content === last.current) {
      return;
    }

    last.current = content;
    saver.change(content);
  }, [content, saver]);

  /** The shelf and the open article are out of date once this succeeds. */
  function refreshShelf(next: AdminArticle) {
    setArticle(next);
    void client.invalidateQueries({ queryKey: ARTICLES_KEY });

    return next;
  }

  return {
    article,
    content,
    saveState: saving.state,
    saveError: saving.error,
    change: (patch: Partial<DraftContent>) => setContent((c) => ({ ...c, ...patch })),
    publish: (slug?: string) =>
      saver.runAfterSave(
        async (version) =>
          refreshShelf(await publishArticle(initial.id, version, slug)).draft.updatedAt,
      ),
    setVisible: (visible: boolean) =>
      saver.runAfterSave(async (version) => {
        refreshShelf(await setVisibility(initial.id, visible));

        // The answer may carry a draft from another device, which this text is not based on
        return version;
      }),
    fetchLatest: () => fetchArticle(initial.id),
    keepMine: async () => saver.overwrite((await fetchArticle(initial.id)).draft.updatedAt),
  };
}
