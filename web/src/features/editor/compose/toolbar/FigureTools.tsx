import type { Editor } from '@tiptap/core';
import { FIGURE_SIZES, type FigureSize } from '@/shared/article/types';
import { run } from './run';
import { TextButton } from './ToolButtons';

interface Props {
  editor: Editor;
  size?: FigureSize;
  hasAlt: boolean;
  onDescribe: () => void;
}

export function FigureTools({ editor, size: current, hasAlt, onDescribe }: Props) {
  return (
    <>
      {(Object.keys(FIGURE_SIZES) as FigureSize[]).map((size) => (
        <TextButton
          key={size}
          pressed={current === size}
          onClick={() => run(editor).updateAttributes('figure', { size }).run()}
        >
          {FIGURE_SIZES[size]}
        </TextButton>
      ))}
      <TextButton onClick={onDescribe}>{hasAlt ? 'Sửa mô tả' : 'Thêm mô tả'}</TextButton>
      <TextButton onClick={() => run(editor).deleteNode('figure').run()}>Xoá hình</TextButton>
    </>
  );
}
