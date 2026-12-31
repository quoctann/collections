import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  primary = false,
  className = '',
  ...props
}: ButtonProps & { primary?: boolean }) {
  return (
    <button
      className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2 border px-4 text-meta ${
        primary ? 'border-ink bg-ink text-ground' : 'border-muted bg-ground'
      } disabled:cursor-not-allowed disabled:border-line disabled:text-muted ${primary ? 'disabled:bg-line' : 'disabled:bg-transparent'} ${className}`}
      {...props}
    />
  );
}

export function Chip({ selected, className = '', ...props }: ButtonProps & { selected: boolean }) {
  return (
    <button
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center gap-2 rounded-2 border border-muted px-3.5 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ground lg:min-h-9 lg:px-2.5 ${className}`}
      {...props}
    />
  );
}

interface SwitchProps {
  checked: boolean;
  onChange: () => void;
  label?: string;
  disabled?: boolean;
  children?: ReactNode;
}

/** `label` names the switch when there is no text next to it. */
export function Switch({ checked, onChange, label, disabled, children }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`group flex min-h-11 items-center justify-between gap-3 text-left ${children ? 'w-full' : ''}`}
    >
      {children}
      <span className="flex h-[26px] w-11 flex-none items-center rounded-full border border-muted px-1 group-aria-checked:justify-end group-aria-checked:border-ink group-aria-checked:bg-ink">
        <span className="size-4 rounded-full bg-muted group-aria-checked:bg-ground" />
      </span>
    </button>
  );
}

export const FIELD =
  'text-field w-full rounded-2 border border-muted bg-ground px-3 placeholder:text-muted aria-invalid:border-2 aria-invalid:border-ink';

/** Problems speak in words and ink: red would mean literature. */
export function Problem({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex gap-2 border-2 border-ink p-3 text-meta">
      <b aria-hidden>!</b>
      <span>{children}</span>
    </p>
  );
}
