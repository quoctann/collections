import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { article, book, doc, heading, paragraph } from '@/shared/test/fixtures';
import { server } from '@/shared/test/server';
import { openApp } from './testApp';

const books = [
  book(),
  book({ id: '2', slug: 'doc-cham', title: 'Đọc chậm', genre: 'critique', date: '2026-10-19' }),
];

const notFound = () => HttpResponse.json({ code: 'not_found', message: '' }, { status: 404 });

beforeEach(() => {
  server.use(http.get('*/api/articles', () => HttpResponse.json(books)));
});

describe('the shelf', () => {
  it('finds books without diacritics and keeps the search in the address', async () => {
    const app = openApp('/');

    await screen.findByRole('link', { name: /Nắng xiên khoai/ });
    await userEvent.type(screen.getByRole('searchbox'), 'doc cham');
    expect(screen.getByRole('link', { name: /Đọc chậm/ })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Nắng xiên khoai/ })).toBeNull();
    expect(app.address()).toBe('/?q=doc+cham');
  });

  it('says so when it is empty', async () => {
    server.use(http.get('*/api/articles', () => HttpResponse.json([])));
    openApp('/');
    expect(await screen.findByRole('heading', { name: 'Kệ còn trống' })).toBeVisible();
  });

  it('without a network still offers the books opened before, and can try again', async () => {
    localStorage.setItem('saved-articles', JSON.stringify([article({ title: 'Bài đã lưu' })]));
    server.use(http.get('*/api/articles', () => HttpResponse.error()));
    openApp('/');
    expect(
      await screen.findByRole('heading', { name: 'Chưa tải được kệ sách' }, { timeout: 3000 }),
    ).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại. Bài bạn đã mở trước đó vẫn đọc được.',
    );
    expect(screen.getByRole('link', { name: /Bài đã lưu/ })).toBeVisible();
    server.use(http.get('*/api/articles', () => HttpResponse.json(books)));
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('link', { name: /Đọc chậm/ })).toBeVisible();
  });
});

describe('an article', () => {
  it('opens from the data in the page without asking the server again', async () => {
    const asked = vi.fn(notFound);

    server.use(http.get('*/api/articles/:slug', asked));
    openApp('/nang-xien-khoai', article());
    expect(await screen.findByText('Chiều xuống chậm.')).toBeVisible();
    await screen.findByRole('navigation', { name: 'Cuốn kế bên' });
    expect(asked).not.toHaveBeenCalled();
    expect(document.title).toBe('Nắng xiên khoai · Quốc Tấn');
  });

  it('found at an old address moves to the current one', async () => {
    server.use(http.get('*/api/articles/ten-cu', () => HttpResponse.json(article())));
    const app = openApp('/ten-cu');

    await screen.findByText('Chiều xuống chậm.');
    await waitFor(() => expect(app.address()).toBe('/nang-xien-khoai'));
  });

  it('that does not exist leads back to the shelf', async () => {
    server.use(http.get('*/api/articles/:slug', notFound));
    openApp('/khong-co');
    expect(await screen.findByRole('heading', { name: 'Cuốn này không có trên kệ' })).toBeVisible();
  });

  it('with three headings lists its chapters', async () => {
    const body = doc(
      heading('Cầu thang'),
      paragraph('Một.'),
      heading('Cái đài'),
      paragraph('Hai.'),
      heading('Mùa nước'),
      paragraph('Ba.'),
    );

    openApp('/nang-xien-khoai', article({ body }));
    await userEvent.click(await screen.findByRole('button', { name: 'Phần 1/3' }));
    expect(screen.getByRole('dialog', { name: 'Các phần' })).toHaveTextContent('Cái đài');
  });

  it('numbers notes through the whole article, also across chapters', async () => {
    const noted = (text: string) => ({
      ...paragraph(text),
      content: [
        { type: 'text', text },
        { type: 'note', attrs: { text: `Ghi ${text}` } },
      ],
    });

    const body = doc(noted('a'), heading('1'), noted('b'), heading('2'), heading('3'), noted('c'));

    openApp('/nang-xien-khoai', article({ body }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ghi chú 3' }));
    expect(screen.getByRole('button', { name: 'Ghi chú 3' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Ghi chú 1' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
