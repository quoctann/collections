import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { parseFilters, serializeFilters, type Filters } from './filters';

/** Search and filters live in the URL, so the back button and shared links just work. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);

  const update = (change: Partial<Filters>) =>
    setParams(serializeFilters({ ...filters, ...change }), {
      replace: true,
      preventScrollReset: true,
    });

  const activeCount =
    [filters.genre, filters.length, filters.year, filters.featured].filter(Boolean).length +
    (filters.sort === 'longest' ? 1 : 0);

  const clear = () => update({ genre: '', length: '', year: '', featured: false, sort: 'newest' });
  const reset = () => setParams({}, { replace: true, preventScrollReset: true });

  return { filters, update, clear, reset, activeCount };
}
