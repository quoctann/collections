import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import type { FigureSize } from '@/shared/article/types';
import type { Topic } from '@/shared/domain/genres';
import { CodeTools } from './CodeTools';
import { FigureTools } from './FigureTools';
import { run } from './run';
import { TableTools } from './TableTools';
import { IconButton, keepFocus } from './ToolButtons';

interface Props {
  editor: Editor;
  topic: Topic;
  onInsert: () => void;
  onNote: () => void;
  onLink: () => void;
  onDescribe: () => void;
}

/** The figure that is selected, or whose caption holds the caret. */
function selectedFigure(editor: Editor) {
  const { selection } = editor.state;

  if (selection instanceof NodeSelection && selection.node.type.name === 'figure') {
    return selection.node;
  }

  return editor.isActive('figure') ? selection.$from.node(1) : null;
}

/** The block that has tools of its own. */
function selectedBlock(editor: Editor) {
  if (selectedFigure(editor)) {
    return 'figure';
  }

  if (editor.isActive('codeBlock')) {
    return 'code';
  }

  return editor.isActive('table') ? 'table' : null;
}

/** Sits right above the phone keyboard: the tools of the selected block, then those for words. */
export function Toolbar({ editor, topic, onInsert, onNote, onLink, onDescribe }: Props) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const figure = selectedFigure(e);

      return {
        bold: e.isActive('bold'),
        italic: e.isActive('italic'),
        code: e.isActive('code'),
        quote: e.isActive('quote'),
        heading: e.isActive('heading'),
        link: e.isActive('link'),
        block: selectedBlock(e),
        size: figure?.attrs.size as FigureSize | undefined,
        hasAlt: !!figure?.attrs.alt,
        language: e.getAttributes('codeBlock').language as string | undefined,
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
      };
    },
  });

  return (
    <div className="border-line bg-ground text-meta max-lg:border-t lg:border-b">
      {s.block && (
        <div
          role="toolbar"
          aria-label="Khối đang chọn"
          className="flex [scrollbar-width:none] items-center gap-1 overflow-x-auto border-b border-line px-3"
        >
          {s.block === 'figure' && (
            <FigureTools editor={editor} size={s.size} hasAlt={s.hasAlt} onDescribe={onDescribe} />
          )}
          {s.block === 'code' && <CodeTools editor={editor} language={s.language} />}
          {s.block === 'table' && <TableTools editor={editor} />}
        </div>
      )}
      <div role="toolbar" aria-label="Định dạng" className="flex items-center px-2">
        <button
          onPointerDown={keepFocus}
          onClick={onInsert}
          aria-label="Chèn"
          className="my-1.5 mr-2 ml-1 min-h-10 min-w-11 rounded-2 bg-ink text-[22px] leading-none text-ground"
        >
          +
        </button>
        <IconButton label="Đậm" pressed={s.bold} onClick={() => run(editor).toggleBold().run()}>
          <b className="font-extrabold">B</b>
        </IconButton>
        <IconButton
          label="Nghiêng"
          pressed={s.italic}
          onClick={() => run(editor).toggleItalic().run()}
        >
          <i className="font-serif">I</i>
        </IconButton>
        <IconButton
          label="Câu trích"
          pressed={s.quote}
          onClick={() => run(editor).toggleQuote().run()}
        >
          <span className="relative top-1.5 font-serif text-[30px] leading-none">“</span>
        </IconButton>
        {topic === 'tech' ? (
          <IconButton
            label="Mã trong câu"
            pressed={s.code}
            onClick={() => run(editor).toggleCode().run()}
          >
            <span className="font-mono text-[14px]">{'<>'}</span>
          </IconButton>
        ) : (
          <IconButton label="Ghi chú" onClick={onNote}>
            <span>
              1<sup>*</sup>
            </span>
          </IconButton>
        )}
        <IconButton
          label="Mục"
          pressed={s.heading}
          onClick={() => run(editor).toggleHeading({ level: 2 }).run()}
          className="max-[350px]:hidden"
        >
          <b className="font-extrabold">H</b>
        </IconButton>
        <IconButton
          label="Liên kết"
          pressed={s.link}
          onClick={onLink}
          className="max-[380px]:hidden"
        >
          <LinkIcon />
        </IconButton>
        <IconButton
          label="Hoàn tác"
          disabled={!s.canUndo}
          onClick={() => run(editor).undo().run()}
          className="ml-auto"
        >
          ↶
        </IconButton>
        <IconButton label="Làm lại" disabled={!s.canRedo} onClick={() => run(editor).redo().run()}>
          ↷
        </IconButton>
      </div>
    </div>
  );
}

const LinkIcon = () => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden
    className="size-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
  >
    <path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500" />
  </svg>
);
