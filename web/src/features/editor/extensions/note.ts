import { mergeAttributes, Node, type Editor } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

/** A numbered note. Its text lives in an attribute and is edited in a sheet. */
export const Note = Node.create<{ onEdit: (editor: Editor, pos: number, text: string) => void }>({
  name: 'note',
  group: 'inline',
  inline: true,
  atom: true,
  addOptions: () => ({ onEdit: () => {} }),
  addAttributes: () => ({
    text: {
      default: '',
      parseHTML: (el) => el.dataset.note,
      renderHTML: (a) => ({ 'data-note': a.text }),
    },
  }),
  parseHTML: () => [{ tag: 'span[data-note]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'span',
    mergeAttributes({ class: 'note-ref' }, HTMLAttributes),
  ],
  addProseMirrorPlugins() {
    const { editor, options } = this;

    return [
      new Plugin({
        props: {
          handleClickOn: (_view, _pos, node, nodePos) => {
            if (node.type.name !== 'note') {
              return false;
            }

            options.onEdit(editor, nodePos, node.attrs.text);

            return true;
          },
        },
      }),
    ];
  },
});
