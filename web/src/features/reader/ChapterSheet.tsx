import type { Chapter } from '@/shared/article/chapters';
import { BottomSheet } from '@/shared/ui/BottomSheet';

interface Props {
  open: boolean;
  chapters: Chapter[];
  current: number;
  onClose: () => void;
  onGo: (index: number) => void;
}

export function ChapterSheet({ open, chapters, current, onClose, onGo }: Props) {
  return (
    <BottomSheet open={open} title="Các phần" onClose={onClose}>
      <ol>
        {chapters.map((c, i) => (
          <li key={i}>
            <button
              type="button"
              aria-current={i === current || undefined}
              onClick={() => {
                onClose();
                onGo(i);
              }}
              className="group flex min-h-13 w-full items-center gap-3 border-b border-line text-left aria-[current]:font-semibold"
            >
              <i
                className="w-[26px] flex-none bg-cloth group-aria-[current]:bg-cover"
                style={{ height: 4 + c.minutes * 2 }}
              />
              <span className="flex-1">{c.title}</span>
              <span className="font-normal text-muted">{c.minutes} phút</span>
            </button>
          </li>
        ))}
      </ol>
    </BottomSheet>
  );
}
