import { useSyncExternalStore } from 'react';

/** Reading progress per book, 0..1, kept on this device only. */
const KEY = 'bookmarks';
let cache: Record<string, number> = read();
const listeners = new Set<() => void>();

function read(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/** Half a percent is precise enough, and scrolling then writes only now and then. */
const STEPS = 200;

export function saveBookmark(id: string, progress: number) {
  const place = progress > 0.05 && progress < 0.97 ? Math.round(progress * STEPS) / STEPS : 0;

  if (place === getBookmark(id)) {
    return;
  }

  const rest = { ...cache };

  delete rest[id];
  cache = place ? { ...rest, [id]: place } : rest;

  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Private mode: bookmarks last until the tab closes.
  }

  listeners.forEach((notify) => notify());
}

export const getBookmark = (id: string) => cache[id] ?? 0;

export const useBookmarks = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);

      return () => {
        listeners.delete(notify);
      };
    },
    () => cache,
  );
