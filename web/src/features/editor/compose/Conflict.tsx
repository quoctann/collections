import { useState } from 'react';
import type { AdminArticle } from '@/shared/api/client';
import { Button } from '@/shared/ui/Controls';
import { explain } from '@/features/editor/messages';

/** Two versions exist and only the writer can tell which one matters. Nothing is dropped before they choose. */
export function Conflict({
  fetchLatest,
  onDiscardMine,
  onKeepMine,
}: {
  fetchLatest: () => Promise<AdminArticle>;
  onDiscardMine: (latest: AdminArticle) => void;
  onKeepMine: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const run = (action: () => Promise<unknown>) => async () => {
    setBusy(true);
    setProblem('');

    try {
      await action();
    } catch (error) {
      setProblem(explain(error));
    }

    setBusy(false);
  };

  return (
    <div role="alert" className="mx-5 my-2 grid gap-3 border-2 border-ink p-3 text-meta lg:mx-8">
      <p>
        Bài này vừa được sửa ở nơi khác nên đã dừng lưu. Chữ bạn gõ ở đây vẫn còn trên máy này.{' '}
        {problem}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={run(onKeepMine)}>
          Giữ bản ở đây
        </Button>
        <Button disabled={busy} onClick={run(async () => onDiscardMine(await fetchLatest()))}>
          Bỏ bản này, nạp bản mới
        </Button>
      </div>
    </div>
  );
}
