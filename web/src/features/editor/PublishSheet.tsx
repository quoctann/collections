import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { AdminArticle, ArticleStatus } from '@/shared/api/client';
import {
  GENRE_IDS,
  GENRES,
  hasDropCap,
  lengthOf,
  spineHeight,
  topicOf,
  TOPIC_IDS,
  TOPICS,
} from '@/shared/lib/books';
import { toSlug } from '@/shared/lib/text';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { Button, Chip, FIELD, Problem, Switch } from '@/shared/ui/Controls';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';
import { TopicIcon } from '@/shared/ui/TopicIcon';
import type { DraftContent } from './adminArticles';
import { explain } from './messages';

/** Video needs a block that does not exist yet. */
const WRITABLE = GENRE_IDS.filter((genre) => genre !== 'video');

const PUBLISH_LABELS: Record<ArticleStatus, string> = {
  draft: 'Đăng ngay',
  hidden: 'Cập nhật và hiện lên kệ',
  published: 'Cập nhật bài',
};

interface Props {
  open: boolean;
  article: AdminArticle;
  content: DraftContent;
  minutes: number;
  onChange: (patch: Partial<DraftContent>) => void;
  onPublish: (slug?: string) => Promise<unknown>;
  onSetVisible: (visible: boolean) => Promise<unknown>;
  onClose: () => void;
}

export function PublishSheet({
  open,
  article,
  content,
  minutes,
  onChange,
  onPublish,
  onSetVisible,
  onClose,
}: Props) {
  // Null follows the title, or keeps the address the article already has
  const [slugInput, setSlugInput] = useState<string | null>(null);
  const publish = useMutation({ mutationFn: onPublish, onSuccess: () => setSlugInput(null) });
  const visibility = useMutation({ mutationFn: onSetVisible });
  const topic = topicOf(content);
  const dropCap = hasDropCap(content);
  const isNew = article.status === 'draft';
  const slug = slugInput?.trim() || undefined;
  const hasTitle = !!content.title.trim();
  const busy = publish.isPending || visibility.isPending;
  const failure = publish.error ?? visibility.error;

  const isPublished =
    publish.isSuccess && article.status === 'published' && !article.hasUnpublishedChanges;

  return (
    <BottomSheet open={open} title={isNew ? 'Đăng bài' : 'Bài này'} onClose={onClose}>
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
      <Switch checked={dropCap} onChange={() => onChange({ dropCap: !dropCap })}>
        Chữ cái đầu to
      </Switch>
      <Switch checked={content.featured} onChange={() => onChange({ featured: !content.featured })}>
        Nên đọc trước (bìa đậm)
      </Switch>

      <div className="mt-3 mb-5 grid gap-4">
        <Labelled label="Mô tả ngắn" hint="Hiện khi chia sẻ liên kết.">
          <textarea
            rows={2}
            maxLength={500}
            value={content.summary}
            onChange={(e) => onChange({ summary: e.target.value })}
            className={`${FIELD} py-2.5`}
          />
        </Labelled>
        <Labelled label="Nhãn độ dài" hint="Thay cho số phút, ví dụ “3 ảnh”. Có thể bỏ trống.">
          <input
            maxLength={40}
            value={content.lengthLabel ?? ''}
            placeholder={`${minutes} phút`}
            onChange={(e) => onChange({ lengthLabel: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </Labelled>
        <Labelled
          label="Đường dẫn"
          hint={isNew ? 'Bỏ trống thì lấy theo tựa.' : 'Đổi xong, đường dẫn cũ vẫn dẫn về bài này.'}
        >
          <input
            value={slugInput ?? article.slug ?? ''}
            placeholder={toSlug(content.title) || 'tua-bai'}
            onChange={(e) => setSlugInput(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
            className={`${FIELD} h-12`}
          />
        </Labelled>
      </div>

      {!isNew && (
        <Switch
          checked={article.status === 'published'}
          disabled={busy}
          onChange={() => visibility.mutate(article.status !== 'published')}
        >
          Trên kệ
        </Switch>
      )}
      <div className="sticky bottom-0 grid gap-3 bg-ground pt-3">
        {failure && !busy && <Problem>{explain(failure)}</Problem>}
        {!hasTitle && <p className="text-muted">Bài cần có tựa trước khi đăng.</p>}
        <Button
          primary
          disabled={busy || !hasTitle}
          onClick={() => publish.mutate(slug === article.slug ? undefined : slug)}
        >
          {publish.isPending ? 'Đang đăng' : PUBLISH_LABELS[article.status]}
        </Button>
        {article.status === 'published' && article.slug && (
          <p role="status" className="flex flex-wrap items-center gap-x-2">
            {isPublished && 'Đã đăng.'}
            <Link
              to={`/${article.slug}`}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Xem bài trên kệ
            </Link>
          </p>
        )}
      </div>
    </BottomSheet>
  );
}

const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset className="mb-4">
    <legend className="mb-2 text-muted">{label}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);

const Labelled = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: ReactNode;
}) => (
  <label className="grid gap-1.5">
    <span>
      {label} <span className="text-muted">{hint}</span>
    </span>
    {children}
  </label>
);
