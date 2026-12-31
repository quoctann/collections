const OPENING = /^["“«‘']+/;
const FIRST_LETTER = /^\p{L}/u;
const MARKS = /[\u0300-\u0303\u0306\u0309\u0323]/;

export interface DropCap {
  /** Number of quotation marks before the letter. They hang in the margin at body size. */
  quotes: number;
  /** The letter carries a diacritic, which takes the topic colour. */
  marked: boolean;
  /** Ơ or Ư: the horn stays ink. */
  horn: boolean;
}

/** Null when the paragraph cannot carry a drop cap: empty, a line of dialogue starting with a dash, a number. */
export function dropCapOf(text: string): DropCap | null {
  const quotes = OPENING.exec(text)?.[0].length ?? 0;
  const letter = FIRST_LETTER.exec(text.slice(quotes))?.[0];

  if (!letter) {
    return null;
  }

  const parts = letter.normalize('NFD');

  return { quotes, marked: MARKS.test(parts), horn: parts.includes('\u031b') };
}

export const dropCapClass = (cap: DropCap) =>
  ['drop-cap', cap.marked && 'drop-cap-marked', cap.marked && cap.horn && 'drop-cap-horn']
    .filter(Boolean)
    .join(' ');
