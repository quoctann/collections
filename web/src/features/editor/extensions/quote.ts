import { InputRule, Node } from '@tiptap/core';
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { depthOf, leaveBlock } from './navigation';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    quote: { toggleQuote: () => ReturnType };
  }
}

/** A quotation, with a source line that readers only see when it is filled in. */
export const Quote = Node.create({
  name: 'quote',
  group: 'block',
  content: 'paragraph+ quoteSource',
  defining: true,
  parseHTML: () => [{ tag: 'blockquote' }],
  renderHTML: ({ HTMLAttributes }) => ['blockquote', HTMLAttributes, 0],
  addCommands() {
    return {
      toggleQuote:
        () =>
        ({ state, tr, dispatch }) => {
          const { $from, $to } = state.selection;
          const { paragraph, quote, quoteSource } = state.schema.nodes;
          const depth = depthOf($from, 'quote');

          if (depth) {
            const node = $from.node(depth);
            const blocks: ProseMirrorNode[] = [];

            node.forEach((child) => {
              if (child.type === paragraph) {
                blocks.push(child);
              } else if (child.content.size) {
                blocks.push(paragraph.create(null, child.content));
              }
            });

            if (dispatch) {
              tr.replaceWith($from.before(depth), $from.after(depth), blocks);
              tr.setSelection(
                TextSelection.near(tr.doc.resolve(Math.min($from.pos - 1, tr.doc.content.size))),
              );
            }

            return true;
          }

          const range = $from.blockRange($to);

          if (!range || range.depth) {
            return false;
          }

          const blocks: ProseMirrorNode[] = [];

          for (let i = range.startIndex; i < range.endIndex; i++) {
            blocks.push(range.parent.child(i));
          }

          if (!blocks.every((b) => b.type === paragraph)) {
            return false;
          }

          if (dispatch) {
            tr.replaceWith(
              range.start,
              range.end,
              quote.create(null, Fragment.from([...blocks, quoteSource.create()])),
            );
            tr.setSelection(
              TextSelection.create(tr.doc, $from.pos + 1, $to.pos + 1),
            ).scrollIntoView();
          }

          return true;
        },
    };
  },
  addInputRules: () => [
    new InputRule({
      find: /^\s*>\s$/,
      handler: ({ chain, range }) => {
        chain().deleteRange(range).toggleQuote().run();
      },
    }),
  ],
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { state, view } = this.editor;
        const { $from, $to } = state.selection;
        const depth = depthOf($from, 'quote');

        if (!depth || !$from.sameParent($to)) {
          return false;
        }

        if ($from.parent.type.name === 'quoteSource') {
          return leaveBlock(this.editor, depth);
        }

        // Enter on an empty last line leaves the quotation
        const quote = $from.node(depth);
        const isLastLine = $from.index(depth) === quote.childCount - 2;

        if ($from.parent.content.size || !isLastLine || quote.childCount < 3) {
          const tr = state.tr.deleteSelection();

          view.dispatch(tr.split(tr.selection.from).scrollIntoView());

          return true;
        }

        view.dispatch(state.tr.delete($from.before(), $from.after()));

        return leaveBlock(this.editor, depth);
      },
      Backspace: () => {
        const { state, view } = this.editor;
        const { $from, empty } = state.selection;

        if (!empty || $from.parentOffset) {
          return false;
        }

        if ($from.parent.type.name === 'quoteSource') {
          view.dispatch(
            state.tr.setSelection(TextSelection.near(state.doc.resolve($from.before()), -1)),
          );

          return true;
        }

        const depth = depthOf($from, 'quote');

        if (depth && $from.index(depth) === 0) {
          return this.editor.commands.toggleQuote();
        }

        // An empty line right after a quotation or a figure: remove the line, go back up
        const before = $from.depth === 1 ? state.doc.resolve($from.before()).nodeBefore : null;

        if (before && ['quote', 'figure'].includes(before.type.name)) {
          const tr = $from.parent.content.size
            ? state.tr
            : state.tr.delete($from.before(), $from.after());

          view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve($from.before()), -1)));

          return true;
        }

        return false;
      },
    };
  },
});

export const QuoteSource = Node.create({
  name: 'quoteSource',
  content: 'text*',
  marks: 'italic',
  selectable: false,
  parseHTML: () => [{ tag: 'footer' }],
  renderHTML: () => ['footer', { class: 'quote-source' }, 0],
});
