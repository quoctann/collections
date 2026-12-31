import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { readInitialArticle } from '@/shared/api/initialData';
import '@/shared/theme/index.css';
import { createQueryClient } from './queryClient';
import { routes } from './routes';

const darkMode = matchMedia('(prefers-color-scheme: dark)');

const applyTheme = () => {
  document.documentElement.dataset.theme = darkMode.matches ? 'dark' : 'light';
};

applyTheme();
darkMode.addEventListener('change', applyTheme);

const client = createQueryClient(readInitialArticle(document));
const router = createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
