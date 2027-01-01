import type { Editor } from '@tiptap/core';
import { run } from './run';
import { TextButton } from './ToolButtons';

export function TableTools({ editor }: { editor: Editor }) {
  return (
    <>
      <TextButton onClick={() => run(editor).addRowAfter().run()}>Thêm hàng</TextButton>
      <TextButton onClick={() => run(editor).addColumnAfter().run()}>Thêm cột</TextButton>
      <TextButton onClick={() => run(editor).deleteRow().run()}>Xoá hàng</TextButton>
      <TextButton onClick={() => run(editor).deleteColumn().run()}>Xoá cột</TextButton>
      <TextButton onClick={() => run(editor).deleteTable().run()}>Xoá bảng</TextButton>
    </>
  );
}
