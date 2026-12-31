import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { splitChapters } from '@/shared/article/chapters';
import { dropCapClass, dropCapOf } from '@/shared/article/dropCap';
import type { ArticleNode } from '@/shared/article/types';

export const dropCapKey = new PluginKey<DecorationSet>('dropCap');

/** Marks the first paragraph, and that of each chapter, with the same classes the reader uses. Nothing is stored in the article. */
export const DropCap = Extension.create<{ isEnabled: () => boolean }>({
  name: 'dropCap',
  addOptions: () => ({ isEnabled: () => false }),
  addProseMirrorPlugins() {
    const { isEnabled } = this.options;

    const decorate = (doc: ProseMirrorNode) => {
      if (!isEnabled()) {
        return DecorationSet.empty;
      }

      const hasChapters = splitChapters(doc.toJSON() as ArticleNode).chapters.length > 0;
      const list: Decoration[] = [];

      doc.forEach((node, pos, index) => {
        const opens = index === 0 || (hasChapters && doc.child(index - 1).type.name === 'heading');
        const cap = opens && node.type.name === 'paragraph' ? dropCapOf(node.textContent) : null;

        if (!cap) {
          return;
        }

        list.push(Decoration.node(pos, pos + node.nodeSize, { class: dropCapClass(cap) }));

        if (cap.quotes) {
          list.push(Decoration.inline(pos + 1, pos + 1 + cap.quotes, { class: 'opening-quote' }));
        }
      });

      return DecorationSet.create(doc, list);
    };

    return [
      new Plugin<DecorationSet>({
        key: dropCapKey,
        state: {
          init: (_config, state) => decorate(state.doc),
          apply: (tr, value) =>
            tr.docChanged || tr.getMeta(dropCapKey) ? decorate(tr.doc) : value,
        },
        props: { decorations: (state) => dropCapKey.getState(state) },
      }),
    ];
  },
});
