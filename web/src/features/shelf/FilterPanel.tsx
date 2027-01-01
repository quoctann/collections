import type { ReactNode } from 'react';
import { GENRE_IDS, GENRES, TOPIC_IDS, TOPICS } from '@/shared/domain/genres';
import { LENGTHS, type Length } from './filters';
import type { Filters } from './filters';
import { Chip, Switch } from '@/shared/ui/Controls';
import { TopicIcon } from '@/shared/ui/TopicIcon';

const Group = ({ legend, children }: { legend: string; children: ReactNode }) => (
  <fieldset className="mb-[18px] min-w-0">
    <legend className="mb-2 text-muted">{legend}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);

export function FilterPanel({
  filters: f,
  years,
  onChange,
}: {
  filters: Filters;
  years: string[];
  onChange: (change: Partial<Filters>) => void;
}) {
  const toggle = <K extends 'topic' | 'genre' | 'length' | 'year'>(key: K, value: Filters[K]) =>
    onChange({ [key]: f[key] === value ? '' : value } as Partial<Filters>);

  return (
    <div className="text-meta">
      <Group legend="Chủ đề">
        {TOPIC_IDS.map((t) => (
          <Chip key={t} data-topic={t} selected={f.topic === t} onClick={() => toggle('topic', t)}>
            <TopicIcon topic={t} className={f.topic === t ? '' : 'text-mark'} />
            {TOPICS[t]}
          </Chip>
        ))}
      </Group>
      <Group legend="Thể loại">
        {GENRE_IDS.filter((g) => !f.topic || GENRES[g].topic === f.topic).map((g) => (
          <Chip key={g} selected={f.genre === g} onClick={() => toggle('genre', g)}>
            {GENRES[g].name}
          </Chip>
        ))}
      </Group>
      <Group legend="Độ dài">
        {(Object.keys(LENGTHS) as Length[]).map((l) => (
          <Chip key={l} selected={f.length === l} onClick={() => toggle('length', l)}>
            {LENGTHS[l]}
          </Chip>
        ))}
      </Group>
      <Group legend="Năm">
        {years.map((y) => (
          <Chip key={y} selected={f.year === y} onClick={() => toggle('year', y)}>
            {y}
          </Chip>
        ))}
      </Group>
      <Group legend="Sắp xếp">
        <Chip selected={f.sort === 'newest'} onClick={() => onChange({ sort: 'newest' })}>
          Mới nhất
        </Chip>
        <Chip selected={f.sort === 'longest'} onClick={() => onChange({ sort: 'longest' })}>
          Dài nhất
        </Chip>
      </Group>
      <Switch checked={f.featured} onChange={() => onChange({ featured: !f.featured })}>
        Chỉ bài nên đọc trước
      </Switch>
    </div>
  );
}
