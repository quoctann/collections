import { lazy, Suspense } from 'react';
import { Outlet, type RouteObject } from 'react-router';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { ReaderPage } from '@/features/reader/ReaderPage';
import { ShelfPage } from '@/features/shelf/ShelfPage';
import { NotFoundPage } from '@/shared/ui/NotFoundPage';
import { AboutPage } from './AboutPage';

const ArticlesPage = lazy(() => import('./WritePages').then((m) => ({ default: m.ArticlesPage })));
const EditPage = lazy(() => import('./WritePages').then((m) => ({ default: m.EditPage })));

/** A new first-level path also goes into api/contract/routes.json: tests then say what the server lacks. */
export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/write',
    element: <RequireAuth />,
    children: [
      {
        element: (
          <Suspense
            fallback={
              <p role="status" className="p-5 text-meta text-muted">
                Đang mở
              </p>
            }
          >
            <Outlet />
          </Suspense>
        ),
        children: [
          { index: true, element: <ArticlesPage /> },
          { path: ':id', element: <EditPage /> },
        ],
      },
    ],
  },
  { path: '/about', element: <AboutPage /> },
  { path: '/', element: <ShelfPage />, children: [{ path: ':slug', element: <ReaderPage /> }] },
  { path: '*', element: <NotFoundPage /> },
];
