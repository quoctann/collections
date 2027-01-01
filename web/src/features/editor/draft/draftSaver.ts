import { ApiError, isApiError } from '@/shared/api/client';

export type SaveState = 'saved' | 'saving' | 'failed' | 'conflict';

const SAVE_AFTER = 1000;
const RETRY_AFTER = 15_000;

/** Text that has not reached the server yet, kept on this device in case the page goes away. */
export interface Backup<T> {
  content: T;
  /** The version on the server this text was written on top of. */
  updatedAt: string;
}

const backupKey = (id: string) => `draft-backup:${id}`;

export function readBackup<T>(id: string): Backup<T> | null {
  try {
    return JSON.parse(localStorage.getItem(backupKey(id)) ?? 'null') as Backup<T> | null;
  } catch {
    return null;
  }
}
export function removeBackup(id: string) {
  try {
    localStorage.removeItem(backupKey(id));
  } catch {
    // Storage is blocked: there was no backup either
  }
}

interface Options<T> {
  id: string;
  updatedAt: string;
  /** Stores the content on top of `updatedAt`, returns the new version exactly as the server wrote it. */
  save: (content: T, updatedAt: string) => Promise<string>;
  /** `error` says why, when the state is failed or conflict. */
  onState?: (state: SaveState, error?: unknown) => void;
}

/** Asking again gives the same answer, except when the server is busy. */
const isFinal = (error: unknown) =>
  error instanceof ApiError && error.status < 500 && error.status !== 429;

const settling = new Map<string, Promise<unknown>>();

/** Resolves once an editor that was just closed has finished its last save. */
export const whenSettled = (id: string) => settling.get(id) ?? Promise.resolve();

/**
 * Saves a draft one request at a time, each on top of the version the previous one returned.
 * When someone else changed the draft it stops, and only goes on when told which version wins.
 */
export function createDraftSaver<T>({ id, updatedAt, save, onState }: Options<T>) {
  let version = updatedAt;
  let state: SaveState = 'saved';
  let pending: { content: T } | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  function setState(next: SaveState, error?: unknown) {
    if (state === next) {
      return;
    }

    state = next;
    onState?.(next, error);
  }

  function backUp() {
    try {
      if (pending) {
        localStorage.setItem(
          backupKey(id),
          JSON.stringify({ content: pending.content, updatedAt: version }),
        );
      }
    } catch {
      // Private mode or full storage: the text still lives in the editor
    }
  }

  function schedule(delay: number) {
    clearTimeout(timer);

    if (!stopped) {
      timer = setTimeout(() => void flush().catch(() => {}), delay);
    }
  }

  async function send() {
    if (state === 'conflict') {
      throw new ApiError(409, 'draft_conflict');
    }

    if (pending) {
      const sent: { content: T } = pending;

      clearTimeout(timer);
      backUp();
      setState('saving');

      try {
        version = await save(sent.content, version);
      } catch (error) {
        backUp();

        if (isApiError(error, 'draft_conflict')) {
          clearTimeout(timer);
          setState('conflict', error);
        } else {
          setState('failed', error);

          if (!isFinal(error)) {
            schedule(RETRY_AFTER);
          }
        }

        throw error;
      }

      // Typed while the request was on its way: that change has its own timer
      if (pending !== sent) {
        return backUp();
      }

      pending = null;
    }

    removeBackup(id);
    setState('saved');
  }

  function enqueue<R>(task: () => Promise<R>): Promise<R> {
    const result = queue.then(task);

    queue = result.catch(() => {});

    return result;
  }

  const flush = () => enqueue(send);

  return {
    state: () => state,
    change(content: T) {
      pending = { content };

      if (state === 'conflict') {
        return backUp();
      }

      setState('saving');
      schedule(SAVE_AFTER);
    },
    /** Saves now. Rejects when the text did not reach the server. */
    flush,
    /** Runs an action that needs everything saved, such as publishing. It returns the version this text is on afterwards. */
    runAfterSave: (action: (updatedAt: string) => Promise<string>) =>
      enqueue(async () => {
        do {
          await send();
        } while (pending);

        version = await action(version);
      }),
    /** After a conflict: keep this text, on top of the version the writer has just been told about. */
    overwrite(latest: string) {
      version = latest;

      if (state === 'conflict') {
        setState('saving');
      }

      return flush();
    },
    start() {
      stopped = false;
    },
    /** The page is closing: save what is left, then stop trying. */
    stop() {
      stopped = true;
      clearTimeout(timer);

      if (!pending || state === 'conflict') {
        return;
      }

      const last = flush()
        .catch(() => {})
        .finally(() => settling.get(id) === last && settling.delete(id));

      settling.set(id, last);
    },
  };
}
export type DraftSaver<T> = ReturnType<typeof createDraftSaver<T>>;
