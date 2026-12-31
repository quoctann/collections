import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router';
import { articleListQuery, articleQuery } from '@/shared/api/articles';
import { isApiError } from '@/shared/api/client';
import { forgetArticle, saveArticle, savedArticles } from '@/shared/lib/savedArticles';
import { NotFoundPage } from '@/shared/ui/NotFoundPage';
import type { ReaderContext } from '@/shared/ui/Spine';
import { Reader } from './Reader';
import { Waiting } from './Waiting';

export function ReaderPage() {
  const { slug = '' } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { data, error, refetch } = useQuery(articleQuery(slug));
  const { data: books = [] } = useQuery(articleListQuery);
  const { onClose } = useOutletContext<ReaderContext>();
  const isGone = isApiError(error, 'not_found');

  useEffect(() => {
    if (data) {
      saveArticle(data);
    }

    if (isGone) {
      forgetArticle(slug);
    }
  }, [data, isGone, slug]);

  // An old address still finds the article: show the current one
  useEffect(() => {
    if (!data || data.slug === slug) {
      return;
    }

    client.setQueryData(articleQuery(data.slug).queryKey, data);
    void navigate({ pathname: `/${data.slug}`, search }, { replace: true });
  }, [client, data, navigate, search, slug]);

  if (isGone) {
    return <NotFoundPage />;
  }

  const article = data ?? (error ? savedArticles().find((a) => a.slug === slug) : undefined);

  if (article) {
    return <Reader key={article.id} article={article} books={books} />;
  }

  const book = books.find((b) => b.slug === slug);

  return (
    <Waiting
      book={book}
      failed={!!error}
      onRetry={() => void refetch()}
      onClose={() => (book ? onClose(book) : void navigate('/'))}
    />
  );
}
