import type { Editor } from '@tiptap/core';
import type { ReactNode } from 'react';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { leaveCurrentBlock } from '@/features/editor/extensions/navigation';

interface Props {
  editor: Editor;
  open: boolean;
  onClose: () => void;
  onImage: () => void;
  onNote: () => void;
  onLink: () => void;
  onProblem: (message: string) => void;
}

/** Everything that can be put into an article. */
export function InsertSheet({ editor, open, onClose, onImage, onNote, onLink, onProblem }: Props) {
  const insert = (action: () => boolean) => () => {
    onClose();

    // A caption only holds words: a new block goes below the picture
    if (editor.isActive('figure')) {
      leaveCurrentBlock(editor);
    }

    if (!action()) {
      onProblem('Chỗ này không chèn được. Đặt con trỏ vào một đoạn văn rồi thử lại.');
    }
  };

  const chain = () => editor.chain().focus();

  return (
    <BottomSheet open={open} title="Chèn vào bài" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2">
        <Tile onClick={onImage}>Hình minh hoạ</Tile>
        <Tile onClick={insert(() => chain().toggleQuote().run())}>Câu trích</Tile>
        <Tile onClick={insert(() => chain().setHorizontalRule().run())}>Ngắt đoạn</Tile>
        <Tile onClick={insert(() => chain().toggleHeading({ level: 2 }).run())}>Mục</Tile>
        <Tile onClick={onNote}>Ghi chú</Tile>
        <Tile onClick={onLink}>Liên kết</Tile>
        <Tile onClick={insert(() => chain().toggleBulletList().run())}>Danh sách</Tile>
        <Tile onClick={insert(() => chain().toggleCodeBlock({ language: 'typescript' }).run())}>
          Khối mã
        </Tile>
        <Tile
          onClick={insert(() =>
            chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
          )}
        >
          Bảng
        </Tile>
      </div>
    </BottomSheet>
  );
}

const Tile = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className="min-h-[58px] rounded-2 border border-muted px-1.5"
  >
    {children}
  </button>
);
