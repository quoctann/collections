import { useEffect, useRef, type ReactNode } from 'react';

/** Native dialog pinned to the bottom edge: focus trap, Escape and backdrop come from the browser. */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      ref.current?.showModal();

      // showModal focuses the close button: move to the field the sheet is for, or to the sheet itself
      const field = ref.current?.querySelector<HTMLElement>('[data-autofocus]');

      (field ?? body.current)?.focus();
    } else {
      ref.current?.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-[480px] overflow-y-auto border-t-6 border-ink bg-ground text-meta text-ink"
    >
      <div ref={body} tabIndex={-1} className="px-5 pt-2 pb-5 outline-none">
        <div className="flex items-center justify-between">
          <strong className="font-semibold">{title}</strong>
          <button onClick={onClose} className="min-h-11 min-w-11 text-right">
            Đóng
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
