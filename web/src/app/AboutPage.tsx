import { Link } from 'react-router';
import { Signature } from '@/shared/ui/Signature';
import { TopicIcon } from '@/shared/ui/TopicIcon';
import { GENRE_IDS, GENRES, TOPIC_IDS, TOPICS } from '@/shared/domain/genres';
import { SITE_NAME, usePageTitle } from '@/shared/lib/site';

export function AboutPage() {
  usePageTitle('Giới thiệu');

  return (
    <main className="mx-auto max-w-[480px]">
      <div className="bg-ink px-5 pt-7 pb-6 text-ground dark:bg-surface dark:text-ink">
        <Link
          to="/"
          className="mb-6 inline-flex min-h-11 items-center text-meta underline underline-offset-4"
        >
          Về kệ sách
        </Link>
        <Signature className="mb-6 w-24" />
        <h1 className="text-title">{SITE_NAME}</h1>
        <p className="mt-2.5 text-meta">Viết, lập trình, chụp ảnh</p>
      </div>
      <div className="px-5 py-7">
        <p className="border-2 border-dashed border-muted p-4 font-serif text-body">
          Hai đến ba câu giới thiệu của bạn nằm ở đây.
        </p>
        <ul className="mt-8 border-b-6 border-ink">
          {TOPIC_IDS.map((t) => (
            <li key={t} data-topic={t} className="mt-0.5 rounded-2 bg-cloth">
              <Link to={`/?topic=${t}`} className="flex min-h-16 items-center gap-3 px-3 py-2">
                <TopicIcon topic={t} className="text-mark" />
                <span>
                  <b className="block text-spine-md">{TOPICS[t]}</b>
                  <span className="text-meta">
                    {GENRE_IDS.filter((g) => GENRES[g].topic === t)
                      .map((g) => GENRES[g].name)
                      .join(', ')}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
