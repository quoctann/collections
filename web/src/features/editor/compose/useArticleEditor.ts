import type { Editor } from '@tiptap/core';
import { useEditor } from '@tiptap/react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ArticleNode } from '@/shared/article/types';
import type { Topic } from '@/shared/domain/genres';
import { createExtensions } from '@/features/editor/extensions';
import { dropCapKey } from '@/features/editor/extensions/dropCap';

export interface ArticleEditorOptions {
  /** Only read when the editor starts. */
  initialBody: ArticleNode;
  topic: Topic;
  dropCap: boolean;
  onChange: (body: ArticleNode) => void;
  onEditNote: (editor: Editor, pos: number, text: string) => void;
}

export function useArticleEditor({
  initialBody,
  topic,
  dropCap,
  onChange,
  onEditNote,
}: ArticleEditorOptions) {
  // Extensions live as long as the editor: they read the current values through this ref
  const live = useRef({ topic, dropCap });

  useLayoutEffect(() => {
    live.current = { topic, dropCap };
  });

  const editor = useEditor({
    // The callbacks run on typing, never while rendering
    // eslint-disable-next-line react-hooks/refs
    extensions: createExtensions({
      isLiterature: () => live.current.topic === 'literature',
      hasDropCap: () => live.current.dropCap,
      onEditNote,
    }),
    content: initialBody,
    editorProps: {
      scrollThreshold: 56,
      scrollMargin: 56,
      attributes: {
        class: 'prose',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Thân bài',
        lang: 'vi',
        autocapitalize: 'sentences',
      },
    },
    shouldRerenderOnTransaction: false,
    onUpdate: ({ editor: e }) => onChange(e.getJSON() as ArticleNode),
  });

  useEffect(() => {
    editor.view.dispatch(editor.state.tr.setMeta(dropCapKey, true));
  }, [editor, dropCap]);
  useKeepCaretVisible(editor);

  return editor;
}

/** When the keyboard opens, the page shrinks: bring the line being written back into view. */
function useKeepCaretVisible(editor: Editor) {
  useEffect(() => {
    const onResize = () => {
      if (editor.isFocused) {
        editor.commands.scrollIntoView();
      }
    };

    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, [editor]);
}
