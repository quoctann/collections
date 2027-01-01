import { useState } from 'react';
import { explain } from '@/features/editor/messages';
import { isApiError, type Media } from '@/shared/api/client';
import { existingNote, figureDescription, linkAtSelection, newNote } from './textRequests';
import type { TextRequest } from './TextSheet';
import { useArticleEditor, type ArticleEditorOptions } from './useArticleEditor';

interface Options extends Omit<ArticleEditorOptions, 'onEditNote'> {
  uploadImage: (file: File) => Promise<Media>;
}

/** The editor, and what the writer puts into it that needs a question, an upload or a word of explanation. */
export function useComposerEditor({ uploadImage, ...options }: Options) {
  /** What the writer has to know. Empty when there is nothing. */
  const [message, setMessage] = useState('');
  /** The question on screen: note text, link address, image description. */
  const [request, setRequest] = useState<TextRequest | null>(null);

  const editor = useArticleEditor({
    ...options,
    onEditNote: (e, pos, text) => setRequest(existingNote(e, pos, text)),
  });

  function editLink() {
    const link = linkAtSelection(editor, setMessage);

    if (link) {
      setRequest(link);
    } else {
      setMessage('Chọn mấy chữ cần gắn liên kết trước đã.');
    }
  }

  async function addImage(file: File) {
    setMessage('Đang tải hình');

    try {
      const { url, width, height } = await uploadImage(file);

      editor.chain().insertFigure({ src: url, width, height }).focus().run();
      setMessage('');
    } catch (error) {
      setMessage(
        isApiError(error)
          ? explain(error)
          : 'Không tải được hình này. Thử lại hoặc chọn hình khác.',
      );
    }
  }

  return {
    editor,
    message,
    showMessage: setMessage,
    request,
    closeRequest: () => setRequest(null),
    addNote: () => setRequest(newNote(editor, setMessage)),
    describeFigure: () => setRequest(figureDescription(editor)),
    editLink,
    addImage,
  };
}
