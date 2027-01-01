import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ARTICLES_KEY } from '@/shared/api/keys';
import { useLogout } from '@/shared/api/session';
import { usePageTitle } from '@/shared/lib/site';
import { stripDiacritics, toTerms } from '@/shared/lib/text';
import { Button, FIELD, Problem } from '@/shared/ui/Controls';
import { adminListQuery, createArticle, setVisibility } from '@/features/editor/api';
import { explain } from '@/features/editor/messages';
import { ArticleTable } from './ArticleTable';
import { STATUSES } from './statuses';

const TABS = ['', 'published', 'draft', 'hidden'] as const;

export function ArticlesPage() {
  usePageTitle('Bài viết');
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useQuery(adminListQuery);
  const articles = list.data ?? [];
  const query = params.get('q') ?? '';
  const status = TABS.find((s) => s === params.get('status')) ?? '';
  const terms = toTerms(query);

  const rows = articles.filter(
    (a) =>
      (!status || a.status === status) && terms.every((t) => stripDiacritics(a.title).includes(t)),
  );

  const create = useMutation({
    mutationFn: createArticle,
    onSuccess: ({ id }) => navigate(`/write/${id}`),
  });

  const visibility = useMutation({
    mutationFn: ({ id, visible }: { id: string; visible: boolean }) => setVisibility(id, visible),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: adminListQuery.queryKey }),
        client.invalidateQueries({ queryKey: ARTICLES_KEY }),
      ]),
  });

  const logout = useLogout();

  function setParam(name: string, value: string) {
    const next = new URLSearchParams(params);

    if (value) {
      next.set(name, value);
    } else {
      next.delete(name);
    }

    setParams(next, { replace: true });
  }

  const failure = create.error ?? visibility.error ?? logout.error;

  function renderList() {
    if (list.isPending) {
      return (
        <p role="status" className="py-6 text-meta text-muted">
          Đang tải danh sách bài
        </p>
      );
    }

    if (!list.data) {
      return (
        <div className="grid justify-items-start gap-3.5 py-6">
          <p role="alert" className="text-meta">
            {explain(list.error)}
          </p>
          <Button onClick={() => void list.refetch()}>Thử lại</Button>
        </div>
      );
    }

    if (!rows.length) {
      return (
        <p className="py-6 text-meta text-muted">
          {articles.length
            ? 'Không có bài nào khớp ở mục này.'
            : 'Chưa có bài nào. Bấm “Viết bài mới” để bắt đầu.'}
        </p>
      );
    }

    return (
      <ArticleTable
        rows={rows}
        busy={visibility.isPending}
        onSetVisible={(id, visible) => visibility.mutate({ id, visible })}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-ground lg:grid lg:grid-cols-[200px_1fr] lg:bg-shelf">
      <nav
        aria-label="Quản trị"
        className="flex items-center gap-5 px-5 pt-4 text-meta lg:flex-col lg:items-start lg:gap-0 lg:border-r lg:border-line lg:pt-6 lg:pl-6"
      >
        <strong className="mr-auto text-heading lg:mb-5">Bài viết</strong>
        <Link to="/" className="flex min-h-11 items-center underline underline-offset-4">
          Về kệ sách
        </Link>
        <button
          type="button"
          onClick={() => logout.mutate()}
          className="min-h-11 underline underline-offset-4"
        >
          Đăng xuất
        </button>
      </nav>
      <main className="min-w-0 bg-ground px-5 pt-3 pb-12 lg:px-7 lg:pt-6">
        <div className="mb-3 flex items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setParam('q', e.target.value)}
            placeholder="Tìm bài"
            aria-label="Tìm bài"
            className={`${FIELD} h-12 min-w-0 flex-1 appearance-none lg:max-w-[420px]`}
          />
          <Button
            primary
            className="flex-none lg:ml-auto"
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            Viết bài mới
          </Button>
        </div>
        {failure && (
          <div className="mb-3">
            <Problem>{explain(failure)}</Problem>
          </div>
        )}
        <div
          role="group"
          aria-label="Trạng thái"
          className="mb-2 flex [scrollbar-width:none] gap-5 overflow-x-auto text-meta"
        >
          {TABS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === status}
              onClick={() => setParam('status', s)}
              className="min-h-11 flex-none decoration-2 underline-offset-6 aria-pressed:underline"
            >
              {s ? STATUSES[s] : 'Tất cả'} {articles.filter((a) => !s || a.status === s).length}
            </button>
          ))}
        </div>

        {renderList()}
      </main>
    </div>
  );
}
