import { expect, it } from 'vitest';
import { routesContract } from '@/shared/test/contract';
import { routes } from './routes';

it('has the same first-level pages as the server, which reserves their names and answers 200', () => {
  const pages = routes.map((r) => r.path!.slice(1)).filter((name) => name && name !== '*');

  expect(pages.sort()).toEqual([...routesContract.pages].sort());
});
