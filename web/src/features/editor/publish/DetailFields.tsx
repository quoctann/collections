import type { ReactNode } from 'react';
import type { DraftContent } from '@/features/editor/api';
import { hasDropCap } from '@/shared/domain/genres';
import { toSlug } from '@/shared/lib/text';
import { FIELD, Switch } from '@/shared/ui/Controls';

interface Props {
  content: DraftContent;
  minutes: number;
  /** Never published, so no link points here yet. */
  isNew: boolean;
  slug: string;
  onChange: (patch: Partial<DraftContent>) => void;
  onSlugChange: (slug: string) => void;
}

export function DetailFields({ content, minutes, isNew, slug, onChange, onSlugChange }: Props) {
  const dropCap = hasDropCap(content);

  return (
    <>
      <Switch checked={dropCap} onChange={() => onChange({ dropCap: !dropCap })}>
        Chữ cái đầu to
      </Switch>
      <Switch checked={content.featured} onChange={() => onChange({ featured: !content.featured })}>
        Nên đọc trước (bìa đậm)
      </Switch>

      <div className="mt-3 mb-5 grid gap-4">
        <Labelled label="Mô tả ngắn" hint="Hiện khi chia sẻ liên kết.">
          <textarea
            rows={2}
            maxLength={500}
            value={content.summary}
            onChange={(e) => onChange({ summary: e.target.value })}
            className={`${FIELD} py-2.5`}
          />
        </Labelled>
        <Labelled label="Nhãn độ dài" hint="Thay cho số phút, ví dụ “3 ảnh”. Có thể bỏ trống.">
          <input
            maxLength={40}
            value={content.lengthLabel ?? ''}
            placeholder={`${minutes} phút`}
            onChange={(e) => onChange({ lengthLabel: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </Labelled>
        <Labelled
          label="Đường dẫn"
          hint={isNew ? 'Bỏ trống thì lấy theo tựa.' : 'Đổi xong, đường dẫn cũ vẫn dẫn về bài này.'}
        >
          <input
            value={slug}
            placeholder={toSlug(content.title) || 'tua-bai'}
            onChange={(e) => onSlugChange(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
            className={`${FIELD} h-12`}
          />
        </Labelled>
      </div>
    </>
  );
}

const Labelled = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: ReactNode;
}) => (
  <label className="grid gap-1.5">
    <span>
      {label} <span className="text-muted">{hint}</span>
    </span>
    {children}
  </label>
);
