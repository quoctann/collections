import type { Editor } from '@tiptap/core';
import { leaveCurrentBlock } from '@/features/editor/extensions/navigation';
import { LANGUAGES } from '@/shared/article/languages';
import { run } from './run';
import { TextButton } from './ToolButtons';

export function CodeTools({ editor, language }: { editor: Editor; language?: string }) {
  return (
    <>
      <select
        aria-label="Ngôn ngữ"
        value={language ?? 'plaintext'}
        onChange={(e) =>
          run(editor).updateAttributes('codeBlock', { language: e.target.value }).run()
        }
        className="min-h-11 bg-ground pr-2 text-field"
      >
        {Object.entries(LANGUAGES).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <TextButton onClick={() => leaveCurrentBlock(editor)}>Viết tiếp bên dưới</TextButton>
    </>
  );
}
