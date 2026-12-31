import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AdminArticle, SaveDraftRequest } from '@/shared/api/client';
import { adminArticle } from '@/shared/test/fixtures';
import { server } from '@/shared/test/server';
import { openApp } from './testApp';

const failure = (status: number, code: string) =>
  HttpResponse.json({ code, message: '' }, { status });

const V2 = '2026-12-29T01:02:04.000001Z';
let stored: AdminArticle;
let log: { action: string; body: Record<string, unknown> }[];
let signedIn: boolean;

/** A small server that keeps one article and checks versions like the real one. */
beforeEach(() => {
  stored = adminArticle();
  log = [];
  signedIn = true;
  server.use(
    http.get('*/api/articles', () => HttpResponse.json([])),
    http.get('*/api/session', () =>
      signedIn ? HttpResponse.json({ username: 'tan' }) : failure(401, 'unauthorized'),
    ),
    http.post('*/api/session', async ({ request }) => {
      const { password } = (await request.json()) as { password: string };

      if (password !== 'dung') {
        return failure(401, 'invalid_credentials');
      }

      signedIn = true;

      return HttpResponse.json({ username: 'tan' });
    }),
    http.get('*/api/admin/articles', () => {
      const { draft, ...rest } = stored;

      return HttpResponse.json([
        {
          ...rest,
          title: draft.title,
          genre: draft.genre,
          minutes: 1,
          featured: false,
          updatedAt: draft.updatedAt,
        },
      ]);
    }),
    http.get('*/api/admin/articles/:id', () => HttpResponse.json(stored)),
    http.put('*/api/admin/articles/:id/draft', async ({ request }) => {
      if (!signedIn) {
        return failure(401, 'unauthorized');
      }

      const body = (await request.json()) as SaveDraftRequest;

      log.push({ action: 'save', body });

      if (body.updatedAt !== stored.draft.updatedAt) {
        return failure(409, 'draft_conflict');
      }

      stored = { ...stored, draft: { ...stored.draft, ...body, updatedAt: V2 } };

      return HttpResponse.json(stored);
    }),
    http.post('*/api/admin/articles/:id/publish', async ({ request }) => {
      const body = (await request.json()) as { slug?: string; updatedAt: string };

      log.push({ action: 'publish', body });

      if (body.slug === 'write') {
        return failure(422, 'invalid_slug');
      }

      stored = {
        ...stored,
        status: 'published',
        slug: body.slug ?? 'mua-giua-pho',
        hasUnpublishedChanges: false,
      };

      return HttpResponse.json(stored);
    }),
    http.put('*/api/admin/articles/:id/visibility', async ({ request }) => {
      const { visible } = (await request.json()) as { visible: boolean };

      stored = { ...stored, status: visible ? 'published' : 'hidden' };

      return HttpResponse.json(stored);
    }),
  );
});

const EDIT = `/write/${adminArticle().id}`;
const title = () => screen.findByRole('textbox', { name: 'Tựa bài' }, { timeout: 5000 });
const until = { timeout: 3000 };

describe('signing in', () => {
  it('leads back to the page that asked for it', async () => {
    signedIn = false;
    const app = openApp(EDIT);

    await userEvent.type(await screen.findByLabelText('Tên đăng nhập'), 'tan');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'sai');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Tên hoặc mật khẩu chưa đúng.');
    await userEvent.clear(screen.getByLabelText('Mật khẩu'));
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'dung');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await title()).toHaveValue('Mưa giữa phố');
    expect(app.address()).toBe(EDIT);
  });
});

describe('the list of articles', () => {
  it('filters by status and takes an article off the shelf', async () => {
    stored = adminArticle({ status: 'published', slug: 'mua', hasUnpublishedChanges: false });
    openApp('/write');
    await userEvent.click(
      await screen.findByRole('switch', { name: 'Hiện trên kệ: Mưa giữa phố' }, { timeout: 5000 }),
    );
    expect(await screen.findByRole('button', { name: 'Ẩn 1' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Nháp 0' }));
    expect(screen.queryByRole('link', { name: /Mưa giữa phố/ })).toBeNull();
  });
});

describe('writing', () => {
  it('saves by itself on top of the version it read', async () => {
    openApp(EDIT);
    await userEvent.type(await title(), ' chiều');
    await waitFor(() => expect(log).toHaveLength(1), until);
    expect(log[0].body).toMatchObject({
      title: 'Mưa giữa phố chiều',
      updatedAt: adminArticle().draft.updatedAt,
    });
    expect(await screen.findByText('Đã lưu')).toBeVisible();
  });

  it('publishes what was just typed, not the version before it', async () => {
    openApp(EDIT);
    await userEvent.type(await title(), '!');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng' }));
    await userEvent.click(screen.getByRole('button', { name: 'Đăng ngay' }));
    expect(await screen.findByRole('link', { name: 'Xem bài trên kệ' })).toHaveAttribute(
      'href',
      '/mua-giua-pho',
    );
    expect(log).toMatchObject([
      { action: 'save', body: { title: 'Mưa giữa phố!' } },
      { action: 'publish', body: { updatedAt: V2 } },
    ]);
    expect(log[1].body).not.toHaveProperty('slug');
  });

  it('explains a slug the server refuses', async () => {
    openApp(EDIT);
    await title();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng' }));
    await userEvent.type(screen.getByLabelText(/Đường dẫn/), 'write');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng ngay' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Đường dẫn này không dùng được');
  });

  it('puts a new block below a picture when the caret is in its caption', async () => {
    const figure = { type: 'figure', attrs: { src: '/media/a', alt: '', size: 'column' } };

    stored = adminArticle({ draft: { ...stored.draft, body: { type: 'doc', content: [figure] } } });
    openApp(EDIT);
    await title();
    await userEvent.click(screen.getByRole('button', { name: 'Chèn' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ngắt đoạn' }));
    await waitFor(() => expect(log).not.toHaveLength(0));
    const blocks = (log[0].body as unknown as SaveDraftRequest).body.content!.map((b) => b.type);

    expect(blocks.slice(0, 1)).toEqual(['figure']);
    expect(blocks).toContain('horizontalRule');
  });

  it('does not offer video, which has no block yet', async () => {
    openApp(EDIT);
    await title();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nghệ' }));
    expect(screen.getByRole('button', { name: 'Nhiếp ảnh' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Video' })).toBeNull();
  });

  it('after a conflict lets the writer keep their own text', async () => {
    openApp(EDIT);
    const field = await title();

    stored = {
      ...stored,
      draft: { ...stored.draft, title: 'Từ máy kia', updatedAt: '2026-12-29T09:00:00Z' },
    };
    await userEvent.type(field, ' của tôi');
    const alert = await screen.findByRole('alert', {}, until);

    expect(alert).toHaveTextContent('vừa được sửa ở nơi khác');
    await userEvent.click(within(alert).getByRole('button', { name: 'Giữ bản ở đây' }));
    await waitFor(() => expect(stored.draft.title).toBe('Mưa giữa phố của tôi'));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('after a conflict can take the other version instead', async () => {
    openApp(EDIT);
    const field = await title();

    stored = {
      ...stored,
      draft: { ...stored.draft, title: 'Từ máy kia', updatedAt: '2026-12-29T09:00:00Z' },
    };
    await userEvent.type(field, '?');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Bỏ bản này, nạp bản mới' }, until),
    );
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Tựa bài' })).toHaveValue('Từ máy kia'),
    );
    expect(stored.draft.title).toBe('Từ máy kia');
  });

  it('still reports a conflict after the article was taken off the shelf from here', async () => {
    stored = adminArticle({ status: 'published', slug: 'mua', hasUnpublishedChanges: false });
    openApp(EDIT);
    const field = await title();

    stored = {
      ...stored,
      draft: { ...stored.draft, title: 'Từ máy kia', updatedAt: '2026-12-29T09:00:00Z' },
    };
    await userEvent.click(screen.getByRole('button', { name: 'Cập nhật' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Trên kệ' }));
    await waitFor(() => expect(stored.status).toBe('hidden'));
    await userEvent.type(field, '!');
    expect(await screen.findByText(/vừa được sửa ở nơi khác/, {}, until)).toBeVisible();
    expect(stored.draft.title).toBe('Từ máy kia');
  });

  it('says why the server refuses to save, until it saves again', async () => {
    server.use(
      http.put('*/api/admin/articles/:id/draft', () => failure(400, 'invalid_body'), {
        once: true,
      }),
    );
    openApp(EDIT);
    await userEvent.type(await title(), '!');
    expect(
      await screen.findByText(/Trong bài có phần máy chủ không nhận/, {}, until),
    ).toBeVisible();
    await userEvent.type(await title(), '!');
    expect(await screen.findByText('Đã lưu', {}, until)).toBeVisible();
    expect(screen.queryByText(/Trong bài có phần máy chủ không nhận/)).toBeNull();
  });

  it('gives back unsaved text after the session ran out and the writer signed in again', async () => {
    openApp(EDIT);
    const field = await title();

    signedIn = false;
    await userEvent.type(field, ' dở dang');
    await userEvent.type(await screen.findByLabelText('Tên đăng nhập', {}, until), 'tan');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'dung');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await title()).toHaveValue('Mưa giữa phố dở dang');
    await waitFor(() => expect(stored.draft.title).toBe('Mưa giữa phố dở dang'), until);
  });
});
