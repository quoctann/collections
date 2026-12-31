import type { Editor } from '@tiptap/core';
import type { ResolvedPos } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';

/** Depth of the nearest `name` around a position, 0 when there is none. */
export const depthOf = ($pos: ResolvedPos, name: string) => {
  for (let d = $pos.depth; d > 0; d--) {
    if ($pos.node(d).type.name === name) {
      return d;
    }
  }

  return 0;
};

/** Puts the cursor in a fresh paragraph after the block at `depth`. */

/** Puts the cursor in a fresh paragraph after the block at `depth`. */
export function leaveBlock(editor: Editor, depth: number) {
  return editor.commands.command(({ tr, state, dispatch }) => {
    const after = state.selection.$from.after(depth);

    if (dispatch) {
      const next = tr.doc.nodeAt(after);

      if (next?.type.name !== 'paragraph' || next.content.size) {
        tr.insert(after, state.schema.nodes.paragraph.create());
      }

      tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView();
    }

    return true;
  });
}
export const leaveCurrentBlock = (editor: Editor) => leaveBlock(editor, 1);
