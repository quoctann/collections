import { useEffect, useRef } from 'react';

export function TitleField({
  value,
  onChange,
  onEnter,
}: {
  value: string;
  onChange: (v: string) => void;
  onEnter: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current!;

    el.style.height = '0';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      maxLength={300}
      value={value}
      placeholder="Tựa bài"
      aria-label="Tựa bài"
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          onEnter();
        }
      }}
      className="-mt-[0.3em] block w-full resize-none overflow-hidden bg-transparent pt-[0.3em] text-[30px] leading-[1.24] font-extrabold tracking-[-0.025em] outline-none placeholder:text-muted lg:text-[44px]"
    />
  );
}
