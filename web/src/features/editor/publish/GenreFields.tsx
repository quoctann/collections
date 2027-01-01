import type { ReactNode } from 'react';
import type { DraftContent } from '@/features/editor/api';
import { GENRE_IDS, GENRES, topicOf, TOPIC_IDS, TOPICS } from '@/shared/domain/genres';
import { Chip } from '@/shared/ui/Controls';
import { TopicIcon } from '@/shared/ui/TopicIcon';

/** Video needs a block that does not exist yet. */
const WRITABLE = GENRE_IDS.filter((genre) => genre !== 'video');

interface Props {
  content: DraftContent;
  onChange: (patch: Partial<DraftContent>) => void;
}

export function GenreFields({ content, onChange }: Props) {
  const topic = topicOf(content);

  return (
    <>
      <Group label="Chủ đề">
        {TOPIC_IDS.map((id) => (
          <Chip
            key={id}
            type="button"
            selected={topic === id}
            onClick={() =>
              topic !== id && onChange({ genre: WRITABLE.find((g) => GENRES[g].topic === id)! })
            }
          >
            <span data-topic={id} className="contents">
              <TopicIcon topic={id} className={topic === id ? '' : 'text-mark'} />
            </span>
            {TOPICS[id]}
          </Chip>
        ))}
      </Group>
      <Group label="Thể loại">
        {GENRE_IDS.filter(
          (g) => GENRES[g].topic === topic && (g !== 'video' || content.genre === 'video'),
        ).map((g) => (
          <Chip
            key={g}
            type="button"
            selected={content.genre === g}
            onClick={() => onChange({ genre: g })}
          >
            {GENRES[g].name}
          </Chip>
        ))}
      </Group>
    </>
  );
}

const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset className="mb-4">
    <legend className="mb-2 text-muted">{label}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);
