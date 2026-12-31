const UPPER_MARKS = /[\u0300\u0301\u0302\u0303\u0306\u0309]/;
const HORN = '\u031b';

/** For search and slugs: "nang xien" matches "Nắng xiên". */
export const stripDiacritics = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

export const toSlug = (text: string) =>
  stripDiacritics(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const toTerms = (query: string) => stripDiacritics(query).split(/\s+/).filter(Boolean);

/** Letter bodies without marks, keeping the horn of ơ ư and the bar of đ. */
export const baseLetters = (word: string) =>
  Array.from(word, (char) => {
    const nfd = char.normalize('NFD');
    const base = nfd[0] === 'i' && UPPER_MARKS.test(nfd) ? 'ı' : nfd[0];

    return (base + (nfd.includes(HORN) ? HORN : '')).normalize('NFC');
  }).join('');
