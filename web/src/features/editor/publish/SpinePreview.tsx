import type { DraftContent } from '@/features/editor/api';
import { lengthOf } from '@/shared/domain/books';
import { topicOf } from '@/shared/domain/genres';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';
import { spineHeight } from '@/shared/ui/spineShape';
import { TopicIcon } from '@/shared/ui/TopicIcon';

/** How the article will look on the shelf. */
export function SpinePreview({ content, minutes }: { content: DraftContent; minutes: number }) {
  const topic = topicOf(content);

  return (
    <div className="mt-1 mb-5 border-b-6 border-ink">
      <div
        data-topic={topic}
        style={{ height: spineHeight(minutes) }}
        className={`flex items-center gap-2.5 overflow-hidden rounded-2 px-3 ${content.featured ? 'plain-title bg-cover text-on-cover' : 'bg-cloth'}`}
      >
        <TopicIcon topic={topic} className={content.featured ? '' : 'text-mark'} />
        <span className="flex-1 text-spine-md text-balance">
          <MarkedTitle>{content.title.trim() || 'Chưa có tựa'}</MarkedTitle>
        </span>
        <span className="whitespace-nowrap">
          {lengthOf({ minutes, lengthLabel: content.lengthLabel })}
        </span>
      </div>
    </div>
  );
}
