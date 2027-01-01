import type { Editor } from '@tiptap/core';

/** Starts a command that keeps the caret in the text without moving the page. */
export const run = (editor: Editor) => editor.chain().focus(undefined, { scrollIntoView: false });
