import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { api, isApiError, unwrap } from '@/shared/api/client';
import { sessionQuery } from '@/shared/api/session';
import { usePageTitle } from '@/shared/lib/site';
import { Button, FIELD, Problem } from '@/shared/ui/Controls';
import { Signature } from '@/shared/ui/Signature';
import { nextPath } from './nextPath';

function explain(error: Error) {
  if (isApiError(error, 'invalid_credentials')) {
    return 'Tên hoặc mật khẩu chưa đúng.';
  }

  if (isApiError(error, 'too_many_attempts')) {
    return 'Bạn đã thử quá nhiều lần. Đợi ít phút rồi thử lại.';
  }

  if (isApiError(error)) {
    return 'Máy chủ chưa xử lý được. Thử lại sau ít phút.';
  }

  return 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
}

export function LoginPage() {
  usePageTitle('Đăng nhập');
  const [params] = useSearchParams();
  const client = useQueryClient();
  const { data: session } = useQuery(sessionQuery);

  const login = useMutation({
    mutationFn: (body: { username: string; password: string }) =>
      unwrap(api.POST('/session', { body })),
    onSuccess: (next) => client.setQueryData(sessionQuery.queryKey, next),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    login.mutate({
      username: String(form.get('username')).trim(),
      password: String(form.get('password')),
    });
  }

  if (session) {
    return <Navigate replace to={nextPath(params.get('next'))} />;
  }

  const problem = login.error ? { 'aria-invalid': true, 'aria-describedby': 'login-problem' } : {};

  return (
    <main className="mx-auto max-w-[400px] px-5 pt-7 pb-12">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center text-meta underline underline-offset-4"
      >
        Về kệ sách
      </Link>
      <Signature className="mt-6 w-16" />
      <h1 className="mt-4 mb-6 text-heading">Đăng nhập để viết</h1>
      <form onSubmit={submit} className="grid gap-4 text-meta">
        <label className="grid gap-2">
          Tên đăng nhập
          <input
            name="username"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className={`${FIELD} h-12`}
            {...problem}
          />
        </label>
        <label className="grid gap-2">
          Mật khẩu
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={`${FIELD} h-12`}
            {...problem}
          />
        </label>
        {login.error && <Problem id="login-problem">{explain(login.error)}</Problem>}
        <Button primary type="submit" disabled={login.isPending}>
          {login.isPending ? 'Đang đăng nhập' : 'Đăng nhập'}
        </Button>
      </form>
    </main>
  );
}
