import { expect, it } from 'vitest';
import { doc } from '@/shared/test/fixtures';
import { toStoredDoc } from './storedDoc';

it('only sends the attributes an article is made of, never what the editor adds for itself', () => {
  const edited = doc(
    {
      type: 'orderedList',
      attrs: { start: 3, type: null },
      content: [{ type: 'listItem', content: [{ type: 'paragraph', attrs: { x: 1 } }] }],
    },
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            { type: 'tableCell', attrs: { colspan: 2, rowspan: 1, colwidth: null, align: null } },
          ],
        },
      ],
    },
    { type: 'figure', attrs: { src: '/media/a', alt: '', size: 'side', width: 10, height: null } },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'a',
          marks: [
            {
              type: 'link',
              attrs: { href: 'https://a.vn', target: '_blank', rel: 'x', class: null },
            },
            { type: 'bold' },
          ],
        },
      ],
    },
  );

  expect(toStoredDoc(edited)).toEqual(
    doc(
      {
        type: 'orderedList',
        attrs: { start: 3 },
        content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }],
      },
      {
        type: 'table',
        content: [
          { type: 'tableRow', content: [{ type: 'tableCell', attrs: { colspan: 2, rowspan: 1 } }] },
        ],
      },
      { type: 'figure', attrs: { src: '/media/a', alt: '', size: 'side', width: 10 } },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'a',
            marks: [{ type: 'link', attrs: { href: 'https://a.vn' } }, { type: 'bold' }],
          },
        ],
      },
    ),
  );
});
