import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const CLASSES = ['', 'text-[1.14em]', 'text-[1.28em]'];

interface TextSize {
  step: number;
  next: () => void;
}

/** The Aa button: one size for every article, kept on this device. */
export const useTextSize = create<TextSize>()(
  persist(
    (set) => ({ step: 0, next: () => set(({ step }) => ({ step: (step + 1) % CLASSES.length })) }),
    {
      name: 'text-size',
    },
  ),
);

export const useTextSizeClass = () => useTextSize((s) => CLASSES[s.step] ?? '');
