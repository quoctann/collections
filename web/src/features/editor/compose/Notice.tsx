/** One line above the text, until the writer closes it. */
export function Notice({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <p
      role="status"
      className="flex items-center justify-between gap-3 bg-surface px-5 text-meta lg:px-8"
    >
      <span className="py-2">{message}</span>
      <button type="button" onClick={onClose} className="min-h-11 min-w-11 text-right">
        Đóng
      </button>
    </p>
  );
}
