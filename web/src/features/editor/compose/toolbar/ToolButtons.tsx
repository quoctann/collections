import type { ReactNode } from 'react';

/** Buttons never take focus, so the phone keyboard stays open. */
export const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();

interface ToolProps {
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

export function IconButton({
  label,
  pressed,
  className = '',
  ...props
}: ToolProps & { label: string; className?: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onPointerDown={keepFocus}
      className={`grid min-h-[50px] min-w-10 flex-none place-items-center text-[17px] disabled:text-line aria-pressed:shadow-[inset_0_-3px_var(--ink)] sm:min-w-[46px] ${className}`}
      {...props}
    />
  );
}

export function TextButton({ pressed, ...props }: ToolProps) {
  return (
    <button
      aria-pressed={pressed}
      onPointerDown={keepFocus}
      className="min-h-11 flex-none px-2 whitespace-nowrap underline-offset-6 aria-pressed:font-semibold aria-pressed:underline aria-pressed:decoration-2"
      {...props}
    />
  );
}
