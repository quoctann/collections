import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { Button } from '@/shared/ui/Controls';
import { FilterPanel } from './FilterPanel';
import { ShelfYear } from './ShelfYear';
import type { OpenBook, ReaderContext } from '@/shared/lib/readerContext';
import { articleListQuery } from '@/shared/api/articles';
import type { Book } from '@/shared/domain/books';
import { SITE_NAME } from '@/shared/lib/site';
import { useMediaQuery } from '@/shared/lib/useMediaQuery';
import { filterBooks, groupByYear, serializeFilters } from './filters';
import { SearchResults } from './SearchResults';
import { EmptyShelf, LoadingShelf, UnreachableShelf } from './ShelfStates';
import { TopicTabs } from './TopicTabs';
import { useBookOpening } from './useBookOpening';
import { useFilters } from './useFilters';

const NO_BOOKS: Book[] = [];

/** On a phone only the newest year is open; the others are squeezed into a pile. */
function visibleBooks(isDesktop: boolean, isNewestYear: boolean) {
  if (isDesktop) {
    return 6;
  }

  return isNewestYear ? 12 : 0;
}

/** The shelf stays mounted behind an open book, so its scroll position and piles survive. */
export function ShelfPage() {
  const list = useQuery(articleListQuery);
  const books = list.data ?? NO_BOOKS;
  const { filters, update, clear, reset, activeCount } = useFilters();
  const [showsFilters, setShowsFilters] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 64rem)');
  const isReading = !useMatch('/');
  const navigate = useNavigate();
  const { search } = useLocation();
  const opening = useBookOpening();

  const shelves = useMemo(() => groupByYear(books), [books]);
  const found = useMemo(() => filterBooks(books, filters), [books, filters]);
  const showsResults = !!filters.query.trim() || activeCount > 0 || (isDesktop && !!filters.topic);

  const onOpen: OpenBook = (book, spine) =>
    opening.open(book, spine, () => navigate({ pathname: `/${book.slug}`, search }));

  const onClose = (book: Book) => opening.close(book, () => navigate({ pathname: '/', search }));

  const panel = (
    <FilterPanel filters={filters} years={shelves.map(([year]) => year)} onChange={update} />
  );

  function renderShelf() {
    if (list.isPending) {
      return <LoadingShelf />;
    }

    if (!list.data) {
      return (
        <UnreachableShelf error={list.error!} onRetry={() => void list.refetch()} onOpen={onOpen} />
      );
    }

    if (!books.length) {
      return <EmptyShelf />;
    }

    if (showsResults) {
      return (
        <SearchResults
          // A new search starts from its first page
          key={serializeFilters(filters).toString()}
          found={found}
          query={filters.query}
          columns={isDesktop ? 3 : 1}
          onOpen={onOpen}
          onReset={reset}
        />
      );
    }

    return (
      <div className="grid gap-9 pt-2 lg:grid-cols-3 lg:items-end lg:gap-x-7 lg:gap-y-10 lg:pt-7">
        {shelves.map(([year, shelf], i) => (
          <ShelfYear
            key={year}
            year={year}
            books={shelf}
            topic={filters.topic}
            limit={visibleBooks(isDesktop, i === 0)}
            onOpen={onOpen}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <div
        inert={isReading}
        className="mx-auto max-w-[400px] px-5 pt-5 pb-12 lg:grid lg:max-w-[1200px] lg:grid-cols-[204px_1fr] lg:gap-10 lg:px-8 lg:pt-7"
      >
        <header className="mb-3 lg:mb-0">
          <h1 className="mb-0 text-heading lg:mb-6">
            <Link to="/">{SITE_NAME}</Link>
          </h1>
          <aside aria-label="Bộ lọc" className="hidden lg:block">
            {panel}
            <Link to="/about" className="mt-4 inline-block text-meta underline underline-offset-4">
              Giới thiệu
            </Link>
          </aside>
        </header>
        <main className="min-w-0">
          <div className="flex gap-2">
            <input
              type="search"
              value={filters.query}
              onChange={(e) => update({ query: e.target.value })}
              placeholder={books.length ? `Tìm trong ${books.length} cuốn` : 'Tìm trong thư viện'}
              aria-label="Tìm trong thư viện"
              className="h-12 min-w-0 flex-1 appearance-none rounded-2 border border-muted bg-ground px-3 text-field placeholder:text-muted"
            />
            <Button onClick={() => setShowsFilters(true)} className="lg:hidden">
              Lọc
              {activeCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[13px] text-ground">
                  {activeCount}
                </span>
              )}
            </Button>
          </div>
          <TopicTabs selected={filters.topic} onSelect={(topic) => update({ topic })} />

          {renderShelf()}
          <Link
            to="/about"
            className="mt-9 inline-flex min-h-11 items-center text-meta underline underline-offset-4 lg:hidden"
          >
            Giới thiệu
          </Link>
        </main>
      </div>
      <BottomSheet
        open={showsFilters && !isDesktop}
        title="Bộ lọc"
        onClose={() => setShowsFilters(false)}
      >
        {panel}
        <div className="sticky bottom-0 flex gap-2 bg-ground pt-2">
          <Button onClick={clear}>Bỏ lọc</Button>
          <Button primary onClick={() => setShowsFilters(false)} className="flex-1">
            {found.length ? `Xem ${found.length} cuốn` : 'Không có cuốn nào'}
          </Button>
        </div>
      </BottomSheet>
      <Outlet context={{ onOpen, onClose } satisfies ReaderContext} />
      {opening.cover}
    </>
  );
}
