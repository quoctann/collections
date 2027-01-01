/** How tall a book stands on the shelf: longer articles are thicker. */
export const spineHeight = (minutes: number) => 40 + Math.round(Math.min(minutes, 38) * 2.9);

/** Spines sit slightly off-grid: [left offset %, width %]. */
const OFFSETS = [
  [0, 100],
  [3, 94],
  [0, 97],
  [1, 99],
  [4, 92],
  [0, 95],
  [2, 96],
  [0, 90],
] as const;

export const spineOffset = (index: number) => OFFSETS[index % OFFSETS.length];
