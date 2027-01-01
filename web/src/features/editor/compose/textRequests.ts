import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { safeLink } from '@/shared/article/types';
import type { TextRequest } from './TextSheet';

type OnProblem = (message: string) => void;

const NOTE = {
  title: 'Ghi chú',
  hint: 'Mở ra ngay dưới đoạn văn khi người đọc chạm vào số.',
  multiline: true,
};

export function newNote(editor: Editor, onProblem: OnProblem): TextRequest {
  const pos = editor.state.selection.to;

  return {
    ...NOTE,
    value: '',
    onSave: (text) => {
      if (
        text &&
        !editor.chain().insertContentAt(pos, { type: 'note', attrs: { text } }).focus().run()
      ) {
        onProblem('Chỗ này không đặt ghi chú được.');
      }
    },
  };
}

export function existingNote(editor: Editor, pos: number, text: string): TextRequest {
  const remove = () =>
    editor
      .chain()
      .deleteRange({ from: pos, to: pos + 1 })
      .focus()
      .run();

  const replace = (value: string) =>
    editor
      .chain()
      .command(({ tr }) => {
        tr.setNodeAttribute(pos, 'text', value);

        return true;
      })
      .focus(pos + 1)
      .run();

  return {
    ...NOTE,
    value: text,
    removeLabel: 'Xoá ghi chú',
    onSave: (value) => (value ? replace(value) : remove()),
    onRemove: remove,
  };
}

/** Null when there is nothing to put a link on. */
export function linkAtSelection(editor: Editor, onProblem: OnProblem): TextRequest | null {
  const { from, to, empty } = editor.state.selection;
  const href: string = editor.getAttributes('link').href ?? '';

  if (empty && !href) {
    return null;
  }

  return {
    title: 'Liên kết',
    hint: 'Địa chỉ',
    value: href,
    removeLabel: 'Gỡ liên kết',
    onSave: (value) => {
      const url = /^[\w-]+(\.[\w-]+)+/.test(value) ? `https://${value}` : value;

      if (!url) {
        return;
      }

      if (!safeLink(url)) {
        return onProblem('Địa chỉ này không dùng được. Bắt đầu bằng https://');
      }

      editor
        .chain()
        .focus()
        .setTextSelection({ from, to })
        .extendMarkRange('link')
        .setLink({ href: url })
        .run();
    },
    onRemove: href
      ? () => editor.chain().focus().extendMarkRange('link').unsetLink().run()
      : undefined,
  };
}

export function figureDescription(editor: Editor): TextRequest {
  const { selection } = editor.state;
  const pos = selection instanceof NodeSelection ? selection.from : selection.$from.before(1);

  return {
    title: 'Mô tả hình',
    hint: 'Cho người dùng trình đọc màn hình và khi hình chưa tải được. Khác với chú thích hiện dưới hình.',
    value: editor.state.doc.nodeAt(pos)?.attrs.alt ?? '',
    multiline: true,
    onSave: (alt) => {
      editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, 'alt', alt));
      editor.commands.focus();
    },
  };
}
