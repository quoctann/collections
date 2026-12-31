import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { Article } from '@/shared/api/client';
import { createQueryClient } from './queryClient';
import { routes } from './routes';

/** The whole app at an address, as a visitor meets it. */
export function openApp(address: string, initialArticle?: Article) {
  const router = createMemoryRouter(routes, { initialEntries: [address] });

  render(
    <QueryClientProvider client={createQueryClient(initialArticle)}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return { address: () => router.state.location.pathname + router.state.location.search };
}
