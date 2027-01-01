import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, isApiError, unwrap } from './client';
import { ADMIN_KEY } from './keys';

/** Null when nobody is signed in. */
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: () =>
    unwrap(api.GET('/session')).catch((error: unknown) => {
      if (isApiError(error) && error.status === 401) {
        return null;
      }

      throw error;
    }),
  staleTime: 60_000,
});

/** Signs out and forgets everything only the writer may see. */
export function useLogout() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/session')),
    onSuccess: () => {
      client.setQueryData(sessionQuery.queryKey, null);
      client.removeQueries({ queryKey: ADMIN_KEY });
    },
  });
}
