import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import { explain } from '@/shared/api/explain';
import { sessionQuery } from '@/shared/api/session';
import { Button } from '@/shared/ui/Controls';

/** The door to the writing pages. The server checks again on every request. */
export function RequireAuth() {
  const { data: session, error, isPending, refetch } = useQuery(sessionQuery);
  const { pathname, search } = useLocation();

  if (session) {
    return <Outlet />;
  }

  if (session === null) {
    return <Navigate replace to={`/login?next=${encodeURIComponent(pathname + search)}`} />;
  }

  return (
    <main className="mx-auto grid max-w-[400px] justify-items-start gap-3.5 px-5 py-12">
      {isPending ? (
        <p role="status" className="text-meta text-muted">
          Đang mở
        </p>
      ) : (
        <>
          <p role="alert" className="text-meta">
            {explain(error)}
          </p>
          <Button primary onClick={() => void refetch()}>
            Thử lại
          </Button>
        </>
      )}
    </main>
  );
}
