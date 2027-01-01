import { EditorContent } from '@tiptap/react';
import { useRef, useState } from 'react';
import type { Opened } from '@/features/editor/draft/opened';
import { useDraft } from '@/features/editor/draft/useDraft';
import { explain } from '@/features/editor/messages';
import { PublishSheet } from '@/features/editor/publish/PublishSheet';
import type { AdminArticle, Media } from '@/shared/api/client';
import { readingMinutes } from '@/shared/article/types';
import { hasDropCap, topicOf } from '@/shared/domain/genres';
import { usePageTitle } from '@/shared/lib/site';
import { ComposerHeader } from './ComposerHeader';
import { Conflict } from './Conflict';
import { InsertSheet } from './InsertSheet';
import { Notice } from './Notice';
import { Preview } from './Preview';
import { TextSheet } from './TextSheet';
import { TitleField } from './TitleField';
import { Toolbar } from './toolbar/Toolbar';
import { useComposerEditor } from './useComposerEditor';
import './editor.css';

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
  const imageInput = useRef<HTMLInputElement>(null);
  const topic = topicOf(content);
  const minutes = readingMinutes(content.body);

  usePageTitle(content.title.trim() || 'Bài chưa có tựa');

  const writing = useComposerEditor({
    initialBody: opened.content.body,
    topic,
    dropCap: hasDropCap(content),
    onChange: (body) => change({ body }),
    uploadImage,
  });

  const { editor, message, showMessage, request } = writing;
  const closePanel = () => setPanel('');

  /** What the insert sheet starts continues somewhere else, so the sheet makes way. */
  const leavePanel = (action: () => void) => () => {
    closePanel();
    action();
  };

  const addNote = leavePanel(writing.addNote);
  const editLink = leavePanel(writing.editLink);

  function addImage(file: File | undefined) {
    closePanel();

    if (file) {
      void writing.addImage(file);
    }
  }

  return (
    <div data-topic={topic} className="flex h-dvh flex-col bg-ground">
      <ComposerHeader
        saveState={saveState}
        isNew={article.status === 'draft'}
        onPreview={() => setPanel('preview')}
        onPublish={() => setPanel('publish')}
      />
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
      {message && <Notice message={message} onClose={() => showMessage('')} />}
      <div className="order-last lg:order-none">
        <Toolbar
          editor={editor}
          topic={topic}
          onInsert={() => setPanel('insert')}
          onNote={addNote}
          onLink={editLink}
          onDescribe={writing.describeFigure}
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
          addImage(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <InsertSheet
        editor={editor}
        open={panel === 'insert'}
        onClose={closePanel}
        onImage={() => imageInput.current?.click()}
        onNote={addNote}
        onLink={editLink}
        onProblem={showMessage}
      />
      <PublishSheet
        open={panel === 'publish'}
        article={article}
        content={content}
        minutes={minutes}
        onChange={change}
        onPublish={draft.publish}
        onSetVisible={draft.setVisible}
        onClose={closePanel}
      />
      {request && (
        <TextSheet
          key={request.title + request.value}
          request={request}
          onClose={writing.closeRequest}
        />
      )}
      {panel === 'preview' && (
        <Preview
          content={content}
          publishedAt={article.publishedAt}
          minutes={minutes}
          onClose={closePanel}
        />
      )}
    </div>
  );
}
