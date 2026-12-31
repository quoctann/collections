import { Node } from '@tiptap/core';
import { NodeSelection, TextSelection, type Selection } from '@tiptap/pm/state';
import { safeImage, type FigureSize } from '@/shared/article/types';
import { depthOf, leaveBlock } from './navigation';

export interface FigureAttrs {
  src: string;
  alt?: string;
  size?: FigureSize;
  width?: number;
  height?: number;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    figure: { insertFigure: (attrs: FigureAttrs) => ReturnType };
  }
}

/** An empty line is replaced; otherwise the figure goes below the current block. */
function placeForFigure({ $from, to }: Selection): [from: number, to: number] {
  if (!$from.depth) {
    return [to, to];
  }

  const isEmptyLine =
    $from.depth === 1 && $from.parent.type.name === 'paragraph' && !$from.parent.content.size;

  return isEmptyLine ? [$from.before(1), $from.after(1)] : [$from.after(1), $from.after(1)];
}

/** An image whose content is its caption. */
export const Figure = Node.create({
  name: 'figure',
  group: 'block',
  content: 'inline*',
  marks: 'italic link',
  isolating: true,
  defining: true,
  addAttributes: () => ({
    src: { default: '' },
    alt: { default: '' },
    size: { default: 'column' },
    width: { default: null },
    height: { default: null },
  }),
  parseHTML: () => [
    {
      tag: 'figure',
      contentElement: 'figcaption',
      getAttrs: (el) => {
        const img = (el as HTMLElement).querySelector('img');

        // A picture stored elsewhere is left out: the server would refuse the whole draft
        return img && safeImage(img.getAttribute('src'))
          ? {
              src: img.getAttribute('src'),
              alt: img.alt,
              size: (el as HTMLElement).dataset.size ?? 'column',
            }
          : false;
      },
    },
  ],
  renderHTML: ({ node }) => [
    'figure',
    { class: 'figure', 'data-size': node.attrs.size },
    ['img', { src: node.attrs.src, alt: node.attrs.alt }],
    ['figcaption', 0],
  ],
  addCommands() {
    return {
      insertFigure:
        (attrs) =>
        ({ state, tr, dispatch }) => {
          const { figure, paragraph } = state.schema.nodes;
          const node = figure.create(attrs);

          const [from, to] = placeForFigure(state.selection);

          if (dispatch) {
            const isLast = to === state.doc.content.size;

            tr.replaceWith(from, to, isLast ? [node, paragraph.create()] : [node]);
            tr.setSelection(TextSelection.create(tr.doc, from + 1)).scrollIntoView();
          }

          return true;
        },
    };
  },
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { selection } = this.editor.state;

        if (selection instanceof NodeSelection && selection.node.type === this.type) {
          return this.editor.commands.command(({ tr, state, dispatch }) => {
            dispatch?.(
              tr
                .insert(selection.to, state.schema.nodes.paragraph.create())
                .setSelection(TextSelection.create(tr.doc, selection.to + 1)),
            );

            return true;
          });
        }

        const depth = depthOf(selection.$from, 'figure');

        return depth ? leaveBlock(this.editor, depth) : false;
      },
      // An empty caption: Backspace selects the picture first, a second one deletes it
      Backspace: () => {
        const { selection } = this.editor.state;
        const depth = depthOf(selection.$from, 'figure');

        if (!depth || !selection.empty || selection.$from.parentOffset) {
          return false;
        }

        return this.editor.commands.setNodeSelection(selection.$from.before(depth));
      },
    };
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      let current = node;
      const dom = document.createElement('figure');
      const image = document.createElement('img');
      const contentDOM = document.createElement('figcaption');

      image.contentEditable = 'false';
      image.draggable = false;
      contentDOM.dataset.placeholder = 'Chú thích, có thể bỏ trống';
      dom.append(image, contentDOM);

      const render = () => {
        dom.className = 'figure';
        dom.dataset.size = current.attrs.size;
        const src = safeImage(current.attrs.src) ?? '';

        if (image.getAttribute('src') !== src) {
          image.src = src;
        }

        image.alt = current.attrs.alt;
        contentDOM.classList.toggle('is-empty', !current.content.size);
      };

      image.addEventListener('click', () => {
        const pos = getPos();

        if (pos !== undefined) {
          editor.chain().setNodeSelection(pos).focus(undefined, { scrollIntoView: false }).run();
        }
      });
      render();

      return {
        dom,
        contentDOM,
        update: (next) => {
          if (next.type !== current.type) {
            return false;
          }

          current = next;
          render();

          return true;
        },
        ignoreMutation: (m) =>
          m.type !== 'selection' &&
          (m.target === dom ||
            m.target === image ||
            (m.target === contentDOM && m.type === 'attributes')),
      };
    };
  },
});
