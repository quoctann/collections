import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { isApiError, type AdminArticle, type Media } from '@/shared/api/client';
import { Button } from '@/shared/ui/Controls';
import { NotFoundPage } from '@/shared/ui/NotFoundPage';
import { adminArticleQuery } from '@/features/editor/draft/articleQuery';
import { removeBackup } from '@/features/editor/draft/draftSaver';
import { explain } from '@/features/editor/messages';
import { openArticle } from '@/features/editor/draft/opened';
import { Composer } from './Composer';

interface Props {
  id: string;
  uploadImage: (file: File) => Promise<Media>;
}

export function EditArticlePage({ id, uploadImage }: Props) {
  const { data, error, refetch } = useQuery(adminArticleQuery(id));

  if (data) {
    return <Opening article={data} uploadImage={uploadImage} />;
  }

  if (isApiError(error, 'not_found') || isApiError(error, 'invalid_request')) {
    return <NotFoundPage />;
  }

  return (
    <main className="mx-auto grid max-w-[660px] justify-items-start gap-3.5 px-5 py-6">
      <Link
        to="/write"
        className="flex min-h-11 items-center text-meta underline underline-offset-4"
      >
        Bài viết
      </Link>
      {error ? (
        <>
          <p role="alert" className="text-meta">
            {explain(error)}
          </p>
          <Button primary onClick={() => void refetch()}>
            Thử lại
          </Button>
        </>
      ) : (
        <p role="status" className="text-meta text-muted">
          Đang mở bài
        </p>
      )}
    </main>
  );
}

function Opening({
  article,
  uploadImage,
}: {
  article: AdminArticle;
  uploadImage: Props['uploadImage'];
}) {
  const [opened, setOpened] = useState(() => openArticle(article));
  const [round, setRound] = useState(0);

  function discardMine(latest: AdminArticle) {
    removeBackup(latest.id);
    setOpened(openArticle(latest));
    setRound(round + 1);
  }

  return (
    <Composer key={round} opened={opened} uploadImage={uploadImage} onDiscardMine={discardMine} />
  );
}
