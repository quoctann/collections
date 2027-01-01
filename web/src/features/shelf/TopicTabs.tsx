import { TOPIC_IDS, TOPICS, type Topic } from '@/shared/domain/genres';
import { TopicIcon } from '@/shared/ui/TopicIcon';

/** The topics on a phone. A wide screen has them in the filter panel. */
export function TopicTabs({
  selected,
  onSelect,
}: {
  selected: Topic | '';
  onSelect: (topic: Topic | '') => void;
}) {
  return (
    <div
      role="group"
      aria-label="Chủ đề"
      className="mt-1 mb-2 flex justify-between text-meta lg:hidden"
    >
      {(['', ...TOPIC_IDS] as const).map((t) => (
        <button
          key={t}
          data-topic={t || undefined}
          aria-pressed={selected === t}
          onClick={() => onSelect(t)}
          className="group flex min-h-11 items-center gap-2"
        >
          {t && <TopicIcon topic={t} className="h-3.5 w-[18px] text-mark" />}
          <span className="decoration-2 underline-offset-6 group-aria-pressed:underline">
            {t ? TOPICS[t] : 'Tất cả'}
          </span>
        </button>
      ))}
    </div>
  );
}
