import { Link } from 'react-router';
import type { SaveState } from '@/features/editor/draft/draftSaver';
import { Button } from '@/shared/ui/Controls';

const SAVE_LABELS: Record<SaveState, string> = {
  saved: 'Đã lưu',
  saving: 'Đang lưu',
  failed: 'Chưa lưu được',
  conflict: 'Đã dừng lưu',
};

interface Props {
  saveState: SaveState;
  /** Never published: the button publishes instead of updating. */
  isNew: boolean;
  onPreview: () => void;
  onPublish: () => void;
}

export function ComposerHeader({ saveState, isNew, onPreview, onPublish }: Props) {
  return (
    <header className="flex items-center gap-3 px-5 py-2 text-meta lg:border-b lg:border-line lg:px-8">
      <Link
        to="/write"
        className="flex min-h-11 flex-none items-center underline underline-offset-4"
      >
        Bài viết
      </Link>
      <span role="status" className="mr-auto min-w-0 truncate text-muted">
        {SAVE_LABELS[saveState]}
      </span>
      <button
        type="button"
        onClick={onPreview}
        className="min-h-11 flex-none underline underline-offset-4"
      >
        Xem thử
      </button>
      <Button primary onClick={onPublish} aria-haspopup="dialog">
        {isNew ? 'Đăng' : 'Cập nhật'}
      </Button>
    </header>
  );
}
