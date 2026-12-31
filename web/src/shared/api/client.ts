import createClient from 'openapi-fetch';
import type { components, paths } from './schema';

type Schemas = components['schemas'];

export type Article = Schemas['Article'];
export type ArticleListItem = Schemas['ArticleListItem'];
export type AdminArticle = Schemas['AdminArticle'];
export type AdminArticleListItem = Schemas['AdminArticleListItem'];
export type ArticleStatus = Schemas['ArticleStatus'];
export type SaveDraftRequest = Schemas['SaveDraftRequest'];
export type Media = Schemas['Media'];
export type ErrorCode = Schemas['ErrorCode'];

/** The server answered, and the answer is no. A lost network stays the TypeError that fetch throws. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** Stable code from api/openapi.yaml, used to choose what the screen says. */
    readonly code: ErrorCode,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

export const isApiError = (error: unknown, code?: ErrorCode): error is ApiError =>
  error instanceof ApiError && (!code || error.code === code);

export const api = createClient<paths>({
  baseUrl: `${location.origin}/api`,
  fetch: (request) => globalThis.fetch(request),
});

const unauthorizedListeners = new Set<() => void>();

/** Called when a request finds that the session is gone. */
export function onUnauthorized(listener: () => void) {
  unauthorizedListeners.add(listener);

  return () => {
    unauthorizedListeners.delete(listener);
  };
}

/** The data of an answer, or an ApiError. */
export async function unwrap<T>(
  answer: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await answer;

  if (response.ok) {
    return data as T;
  }

  // Something in between, such as a proxy, may answer without a code
  const code = (error as { code?: ErrorCode } | undefined)?.code;
  const failure = new ApiError(response.status, code ?? 'internal');

  if (failure.code === 'unauthorized') {
    unauthorizedListeners.forEach((notify) => notify());
  }

  throw failure;
}
