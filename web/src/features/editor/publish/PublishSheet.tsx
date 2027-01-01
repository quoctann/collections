import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import type { DraftContent } from '@/features/editor/api';
import { explain } from '@/features/editor/messages';
import type { AdminArticle, ArticleStatus } from '@/shared/api/client';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { Button, Problem, Switch } from '@/shared/ui/Controls';
import { DetailFields } from './DetailFields';
import { GenreFields } from './GenreFields';
import { SpinePreview } from './SpinePreview';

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
  const isNew = article.status === 'draft';
  const slug = slugInput?.trim() || undefined;
  const hasTitle = !!content.title.trim();
  const busy = publish.isPending || visibility.isPending;
  const failure = publish.error ?? visibility.error;

  const isPublished =
    publish.isSuccess && article.status === 'published' && !article.hasUnpublishedChanges;

  return (
    <BottomSheet open={open} title={isNew ? 'Đăng bài' : 'Bài này'} onClose={onClose}>
      <SpinePreview content={content} minutes={minutes} />
      <GenreFields content={content} onChange={onChange} />
      <DetailFields
        content={content}
        minutes={minutes}
        isNew={isNew}
        slug={slugInput ?? article.slug ?? ''}
        onChange={onChange}
        onSlugChange={setSlugInput}
      />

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
