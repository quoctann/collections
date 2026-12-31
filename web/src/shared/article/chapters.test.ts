import { describe, expect, it } from 'vitest';
import { doc, heading, paragraph } from '@/shared/test/fixtures';
import { splitChapters } from './chapters';

const words = (count: number) => paragraph(Array(count).fill('chữ').join(' '));

describe('splitChapters', () => {
  it('keeps an article with fewer than three headings in one piece', () => {
    const body = doc(
      paragraph('Mở'),
      heading('Một'),
      paragraph('a'),
      heading('Hai'),
      paragraph('b'),
    );

    expect(splitChapters(body)).toEqual({ intro: body, chapters: [] });
  });

  it('makes one chapter per heading from three headings on, each with its own minutes', () => {
    const body = doc(
      heading('Một'),
      words(480),
      heading('Hai'),
      words(240),
      heading('Ba'),
      words(10),
    );

    const { intro, chapters } = splitChapters(body);

    expect(intro).toBeNull();
    expect(chapters.map((c) => [c.title, c.minutes])).toEqual([
      ['Một', 2],
      ['Hai', 1],
      ['Ba', 1],
    ]);
    expect(chapters[1].doc).toEqual(doc(words(240)));
  });

  it('keeps the text before the first heading as an introduction', () => {
    const { intro, chapters } = splitChapters(
      doc(paragraph('Mở'), heading('Một'), heading('Hai'), heading('Ba')),
    );

    expect(intro).toEqual(doc(paragraph('Mở')));
    expect(chapters).toHaveLength(3);
  });
});
