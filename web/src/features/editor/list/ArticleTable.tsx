import { Link } from 'react-router';
import type { AdminArticleListItem } from '@/shared/api/client';
import { genreName, topicOf } from '@/shared/domain/genres';
import { spineHeight } from '@/shared/ui/spineShape';
import { formatDay } from '@/shared/lib/dates';
import { Switch } from '@/shared/ui/Controls';
import { STATUSES } from './statuses';

const statusOf = (a: AdminArticleListItem) =>
  STATUSES[a.status] +
  (a.status !== 'draft' && a.hasUnpublishedChanges ? ', có sửa chưa đăng' : '');

interface Props {
  rows: AdminArticleListItem[];
  /** A change is on its way: the switches wait for it. */
  busy: boolean;
  onSetVisible: (id: string, visible: boolean) => void;
}

/** A table on a wide screen, a list of links on a phone. */
export function ArticleTable({ rows, busy, onSetVisible }: Props) {
  return (
    <table className="block w-full text-meta lg:table">
      <thead className="hidden text-left lg:table-header-group">
        <tr className="h-10 *:pr-4 *:font-semibold">
          <th>
            <span className="sr-only">Gáy</span>
          </th>
          <th>Tựa</th>
          <th>Thể loại</th>
          <th>Trạng thái</th>
          <th>Sửa lần cuối</th>
          <th>Trên kệ</th>
        </tr>
      </thead>
      <tbody className="block lg:table-row-group">
        {rows.map((a) => (
          <tr
            key={a.id}
            data-topic={topicOf(a)}
            className={`grid grid-cols-[30px_1fr_auto] items-center gap-x-3 border-b border-line py-2 lg:table-row lg:h-[58px] lg:*:pr-4 ${a.status === 'hidden' ? 'text-muted' : ''}`}
          >
            <td>
              <div
                className={`w-[30px] rounded-2 lg:w-11 ${a.featured ? 'bg-cover' : 'bg-cloth'} ${a.status === 'hidden' ? 'opacity-30' : ''}`}
                style={{ height: Math.round(spineHeight(a.minutes) * 0.32) }}
              />
            </td>
            <td>
              <Link
                to={`/write/${a.id}`}
                className="flex min-h-11 flex-col justify-center text-[16px] font-semibold underline-offset-4 hover:underline"
              >
                {a.title.trim() || 'Chưa có tựa'}
                <small className="text-[14px] font-normal text-muted lg:hidden">
                  {genreName(a)} · {statusOf(a)}
                </small>
              </Link>
            </td>
            <td className="hidden lg:table-cell">{genreName(a)}</td>
            <td className="hidden lg:table-cell">{statusOf(a)}</td>
            <td className="hidden lg:table-cell">{formatDay(a.updatedAt)}</td>
            <td>
              {a.status !== 'draft' && (
                <Switch
                  label={`Hiện trên kệ: ${a.title}`}
                  checked={a.status === 'published'}
                  disabled={busy}
                  onChange={() => onSetVisible(a.id, a.status !== 'published')}
                />
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
