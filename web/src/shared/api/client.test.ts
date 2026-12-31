import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { server } from '@/shared/test/server';
import { api, onUnauthorized, unwrap } from './client';

it('turns an error answer into an ApiError carrying the stable code', async () => {
  server.use(
    http.get('*/api/articles/:slug', () =>
      HttpResponse.json({ code: 'not_found', message: 'x' }, { status: 404 }),
    ),
  );
  await expect(
    unwrap(api.GET('/articles/{slug}', { params: { path: { slug: 'a' } } })),
  ).rejects.toMatchObject({ status: 404, code: 'not_found' });
});

it('survives an error that is not JSON, such as one from a proxy', async () => {
  server.use(http.get('*/api/articles', () => new HttpResponse('<html>', { status: 502 })));
  await expect(unwrap(api.GET('/articles'))).rejects.toMatchObject({
    status: 502,
    code: 'internal',
  });
});

it('announces an expired session, but not a wrong password', async () => {
  const listener = vi.fn();
  const stop = onUnauthorized(listener);

  server.use(
    http.get('*/api/admin/articles', () =>
      HttpResponse.json({ code: 'unauthorized', message: '' }, { status: 401 }),
    ),
    http.post('*/api/session', () =>
      HttpResponse.json({ code: 'invalid_credentials', message: '' }, { status: 401 }),
    ),
  );
  await unwrap(api.POST('/session', { body: { username: 'a', password: 'b' } })).catch(() => {});
  expect(listener).not.toHaveBeenCalled();
  await unwrap(api.GET('/admin/articles')).catch(() => {});
  expect(listener).toHaveBeenCalledOnce();
  stop();
});
