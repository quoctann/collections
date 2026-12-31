import { expect, test } from '@playwright/test';

const username = process.env.E2E_USERNAME;
const password = process.env.E2E_PASSWORD;

test('đăng nhập, viết, đăng, rồi tìm và đọc bài', async ({ page, browser }, info) => {
  test.skip(!username || !password, 'Cần E2E_USERNAME và E2E_PASSWORD');
  const stamp = `${info.project.name} ${Date.now()}`;
  const title = `Mưa qua phố ${stamp}`;

  await page.goto('/write');
  await page.getByLabel('Tên đăng nhập').fill(username!);
  await page.getByLabel('Mật khẩu').fill(password!);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByRole('button', { name: 'Viết bài mới' }).click();

  await page.getByRole('textbox', { name: 'Tựa bài' }).fill(title);
  await page.getByRole('textbox', { name: 'Thân bài' }).click();
  await page.keyboard.type('Mưa xuống đúng lúc đèn đỏ.');
  await expect(page.getByText('Đã lưu', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Đăng', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng ngay' }).click();
  const link = page.getByRole('link', { name: 'Xem bài trên kệ' });

  await expect(link).toBeVisible();
  const address = (await link.getAttribute('href'))!;

  // A reader: no session, straight to the shared link
  const visitor = await browser.newContext();
  const reader = await visitor.newPage();

  await reader.goto(new URL(address, page.url()).href);
  await expect(reader.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(reader.getByText('Mưa xuống đúng lúc đèn đỏ.')).toBeVisible();

  await reader.getByRole('button', { name: 'Về kệ sách' }).click();
  await reader.getByRole('searchbox').fill(`mua qua pho ${stamp}`);
  await reader.getByRole('link', { name: new RegExp(title) }).click();
  await expect(reader).toHaveURL(new RegExp(address));
  await visitor.close();
});
