import { describe, expect, it } from 'vitest';
import { planImage } from './prepareImage';

const plan = (type: string, size: number, width: number, height: number) =>
  planImage({ type, size }, { width, height });

describe('planImage', () => {
  it('always redraws JPEG and WebP, so the place a photo was taken never leaves the device', () => {
    expect(plan('image/jpeg', 1000, 100, 50)).toEqual({
      width: 100,
      height: 50,
      type: 'image/jpeg',
    });
    expect(plan('image/webp', 1000, 100, 50)).toEqual({
      width: 100,
      height: 50,
      type: 'image/webp',
    });
  });
  it('shrinks large pictures to 1600 on the longest side', () => {
    expect(plan('image/jpeg', 9e6, 3000, 4000)).toEqual({
      width: 1200,
      height: 1600,
      type: 'image/jpeg',
    });
  });
  it('sends small PNG and animated GIF untouched', () => {
    expect(plan('image/png', 1000, 100, 50)).toMatchObject({ type: null });
    expect(plan('image/gif', 9e6, 3000, 50)).toMatchObject({ width: 3000, type: null });
  });
  it('turns formats the server refuses into ones it accepts', () => {
    expect(plan('image/svg+xml', 1000, 100, 50)).toMatchObject({ type: 'image/webp' });
    expect(plan('image/avif', 1000, 100, 50)).toMatchObject({ type: 'image/jpeg' });
  });
});
