import { EditorContent } from '@tiptap/react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { isApiError, type AdminArticle, type Media } from '@/shared/api/client';
import { readingMinutes } from '@/shared/article/types';
import { hasDropCap, topicOf } from '@/shared/lib/books';
import { usePageTitle } from '@/shared/lib/site';
import { Button } from '@/shared/ui/Controls';
import { Conflict } from './Conflict';
import type { SaveState } from './draftSaver';
import { InsertSheet } from './InsertSheet';
import { explain } from './messages';
import type { Opened } from './opened';
import { Preview } from './Preview';
import { PublishSheet } from './PublishSheet';
import { existingNote, figureDescription, linkAtSelection, newNote } from './textRequests';
import { TextSheet, type TextRequest } from './TextSheet';
import { TitleField } from './TitleField';
import { Toolbar } from './Toolbar';
import { useArticleEditor } from './useArticleEditor';
import { useDraft } from './useDraft';
import './editor.css';

const SAVE_LABELS: Record<SaveState, string> = {
  saved: 'Đã lưu',
  saving: 'Đang lưu',
  failed: 'Chưa lưu được',
  conflict: 'Đã dừng lưu',
};

interface Props {
  opened: Opened;
  uploadImage: (file: File) => Promise<Media>;
  /** After a conflict, the writer chose the version on the server. */
  onDiscardMine: (latest: AdminArticle) => void;
}

export function Composer({ opened, uploadImage, onDiscardMine }: Props) {
  const draft = useDraft(opened);
  const { article, content, saveState, saveError, change } = draft;
  const [panel, setPanel] = useState<'' | 'insert' | 'publish' | 'preview'>('');
  const [request, setRequest] = useState<TextRequest | null>(null);
  const [message, setMessage] = useState('');
  const imageInput = useRef<HTMLInputElement>(null);
  const topic = topicOf(content);
  const minutes = readingMinutes(content.body);

  usePageTitle(content.title.trim() || 'Bài chưa có tựa');

  const editor = useArticleEditor({
    initialBody: opened.content.body,
    topic,
    dropCap: hasDropCap(content),
    onChange: (body) => change({ body }),
    onEditNote: (e, pos, text) => setRequest(existingNote(e, pos, text)),
  });

  function addNote() {
    setPanel('');
    setRequest(newNote(editor, setMessage));
  }

  function editLink() {
    setPanel('');
    const link = linkAtSelection(editor, setMessage);

    if (link) {
      setRequest(link);
    } else {
      setMessage('Chọn mấy chữ cần gắn liên kết trước đã.');
    }
  }

  async function addImage(file: File | undefined) {
    setPanel('');

    if (!file) {
      return;
    }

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

  return (
    <div data-topic={topic} className="flex h-dvh flex-col bg-ground">
      <header className="flex items-center gap-3 px-5 py-2 text-meta lg:border-b lg:border-line lg:px-8">
        <Link
          to="/write"
          className="flex min-h-11 flex-none items-center underline underline-offset-4"
        >
          Bài viết
        </Link>
        <span role="status" className="mr-auto min-w-0 truncate text-muted">
          {SAVE_LABELS[saveState]}
        </span>
        <button
          type="button"
          onClick={() => setPanel('preview')}
          className="min-h-11 flex-none underline underline-offset-4"
        >
          Xem thử
        </button>
        <Button primary onClick={() => setPanel('publish')} aria-haspopup="dialog">
          {article.status === 'draft' ? 'Đăng' : 'Cập nhật'}
        </Button>
      </header>
      {saveState === 'conflict' && (
        <Conflict
          fetchLatest={draft.fetchLatest}
          onDiscardMine={onDiscardMine}
          onKeepMine={draft.keepMine}
        />
      )}
      {saveState === 'failed' && (
        <p role="alert" className="bg-surface px-5 py-2 text-meta lg:px-8">
          {explain(saveError)}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="flex items-center justify-between gap-3 bg-surface px-5 text-meta lg:px-8"
        >
          <span className="py-2">{message}</span>
          <button
            type="button"
            onClick={() => setMessage('')}
            className="min-h-11 min-w-11 text-right"
          >
            Đóng
          </button>
        </p>
      )}
      <div className="order-last lg:order-none">
        <Toolbar
          editor={editor}
          topic={topic}
          onInsert={() => setPanel('insert')}
          onNote={addNote}
          onLink={editLink}
          onDescribe={() => setRequest(figureDescription(editor))}
        />
      </div>
      <div
        className="flex-1 overflow-x-hidden overflow-y-auto"
        onClick={(e) => e.target === e.currentTarget && editor.commands.focus('end')}
      >
        <div className="mx-auto max-w-[660px] px-5 pt-3 pb-24 lg:pt-10">
          <TitleField
            value={content.title}
            onChange={(title) => change({ title })}
            onEnter={() => editor.commands.focus('start')}
          />
          <EditorContent editor={editor} className="mt-5 font-serif text-body lg:text-[20px]" />
        </div>
      </div>

      <input
        ref={imageInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void addImage(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <InsertSheet
        editor={editor}
        open={panel === 'insert'}
        onClose={() => setPanel('')}
        onImage={() => imageInput.current?.click()}
        onNote={addNote}
        onLink={editLink}
        onProblem={setMessage}
      />
      <PublishSheet
        open={panel === 'publish'}
        article={article}
        content={content}
        minutes={minutes}
        onChange={change}
        onPublish={draft.publish}
        onSetVisible={draft.setVisible}
        onClose={() => setPanel('')}
      />
      {request && (
        <TextSheet
          key={request.title + request.value}
          request={request}
          onClose={() => setRequest(null)}
        />
      )}
      {panel === 'preview' && (
        <Preview
          content={content}
          publishedAt={article.publishedAt}
          minutes={minutes}
          onClose={() => setPanel('')}
        />
      )}
    </div>
  );
}
