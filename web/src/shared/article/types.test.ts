import { describe, expect, it } from 'vitest';
import { articleContract } from '@/shared/test/contract';
import { doc, paragraph } from '@/shared/test/fixtures';
import { plainText, readingMinutes, safeImage, safeLink } from './types';

const { links, images, readingMinutes: minutes } = articleContract;

describe('safeLink', () => {
  it.each(links.allowed)('lets %j through', (href) => expect(safeLink(href)).toBe(href));
  it.each([...links.refused, 42, null])('drops %j', (href) =>
    expect(safeLink(href)).toBeUndefined(),
  );
});

describe('safeImage', () => {
  it.each(images.allowed)('lets %j through', (src) => expect(safeImage(src)).toBe(src));
  it.each([...images.refused, null])('drops %j', (src) => expect(safeImage(src)).toBeUndefined());
});

describe('readingMinutes', () => {
  it.each(minutes)('$name', ({ body, minutes: expected }) =>
    expect(readingMinutes(body)).toBe(expected),
  );
});

describe('plainText', () => {
  it('keeps code exactly, blank last line included', () => {
    const code = { type: 'codeBlock', content: [{ type: 'text', text: '  a\n\n' }] };

    expect(plainText(code)).toBe('  a\n\n');
  });
  it('puts blocks on their own lines', () => {
    expect(plainText(doc(paragraph('a'), paragraph('b')))).toBe('a\nb');
  });
});
