import { Link } from 'react-router';
import { usePageTitle } from '@/shared/lib/site';

export function NotFoundPage() {
  usePageTitle('Không tìm thấy');

  return (
    <div className="fixed inset-0 z-10 overflow-y-auto bg-shelf">
      <div className="mx-auto grid max-w-[400px] justify-items-start gap-3.5 px-5 py-12">
        <h1 className="text-heading">Cuốn này không có trên kệ</h1>
        <p className="text-meta">Có thể bài đã được cất đi hoặc đổi đường dẫn.</p>
        <Link
          to="/"
          className="inline-flex min-h-[46px] items-center rounded-2 bg-ink px-4 text-meta text-ground"
        >
          Về kệ sách
        </Link>
        <div aria-hidden className="mt-6 w-full border-b-6 border-ink">
          <div data-topic="literature" className="h-14 rounded-2 bg-cover" />
          <div className="mt-0.5 ml-[3%] grid h-20 w-[94%] place-items-center rounded-2 border-2 border-dashed border-muted text-meta text-muted">
            Chỗ trống
          </div>
          <div data-topic="art" className="mt-0.5 h-16 w-[97%] rounded-2 bg-cover" />
        </div>
      </div>
    </div>
  );
}
