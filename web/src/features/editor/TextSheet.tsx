import { useState } from 'react';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { Button } from '@/shared/ui/Controls';

export interface TextRequest {
  title: string;
  hint: string;
  value: string;
  multiline?: boolean;
  /** Shown when there is something to remove. */
  removeLabel?: string;
  onSave: (value: string) => void;
  onRemove?: () => void;
}

/** One question, one field: note text, link address, image description. */
export function TextSheet({ request, onClose }: { request: TextRequest; onClose: () => void }) {
  const [value, setValue] = useState(request.value);
  const field = 'text-field w-full rounded-2 border border-muted bg-ground p-3';

  const save = () => {
    request.onSave(value.trim());
    onClose();
  };

  return (
    <BottomSheet open title={request.title} onClose={onClose}>
      <label className="block">
        <span className="mb-2 block text-muted">{request.hint}</span>
        {request.multiline ? (
          <textarea
            data-autofocus
            rows={3}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={field}
          />
        ) : (
          <input
            data-autofocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && save()}
            className={field}
          />
        )}
      </label>
      <div className="mt-3 flex gap-2">
        {request.onRemove && (
          <Button
            onClick={() => {
              request.onRemove!();
              onClose();
            }}
          >
            {request.removeLabel}
          </Button>
        )}
        <Button primary className="flex-1" onClick={save}>
          Xong
        </Button>
      </div>
    </BottomSheet>
  );
}
