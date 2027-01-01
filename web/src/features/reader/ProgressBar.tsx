import type { Topic } from '@/shared/domain/genres';
import { TopicIcon } from '@/shared/ui/TopicIcon';

interface Props {
  topic: Topic;
  progress: number;
  minutes: number;
  chapter: number;
  chapterCount: number;
  ticks: number[];
  onOpenChapters: () => void;
}

/** The line at the bottom: the chapter, how far, and how long is left. */
export function ProgressBar({
  topic,
  progress,
  minutes,
  chapter,
  chapterCount,
  ticks,
  onOpenChapters,
}: Props) {
  const minutesLeft = Math.ceil(minutes * (1 - progress));

  return (
    <div className="absolute inset-x-0 bottom-0 flex h-13 items-center gap-4 bg-ground px-5 text-meta lg:px-8">
      {chapterCount > 0 && (
        <button
          type="button"
          onClick={onOpenChapters}
          aria-haspopup="dialog"
          className="min-h-11 underline underline-offset-4"
        >
          Phần {chapter + 1}/{chapterCount}
        </button>
      )}
      <div className="relative h-px flex-1 bg-muted">
        {chapterCount > 0 &&
          ticks.map((t, i) => (
            <span
              key={i}
              className="absolute -top-1 h-2.5 w-0.5 bg-ink"
              style={{ left: `${t * 100}%` }}
            />
          ))}
        <span className="absolute bottom-0" style={{ left: `calc(${progress} * (100% - 22px))` }}>
          <TopicIcon topic={topic} className="text-mark" />
        </span>
      </div>
      {minutesLeft ? `Còn ${minutesLeft} phút` : 'Hết bài'}
    </div>
  );
}
