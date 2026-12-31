import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import type { ReactNode } from 'react';
import { LANGUAGES } from '@/shared/article/languages';
import { FIGURE_SIZES, type FigureSize } from '@/shared/article/types';
import type { Topic } from '@/shared/lib/books';
import { leaveCurrentBlock } from './extensions/navigation';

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

/** Sits right above the phone keyboard. Buttons never take focus, so the keyboard stays open. */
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

  const run = () => editor.chain().focus(undefined, { scrollIntoView: false });

  const updateFigure = (attrs: Record<string, unknown>) =>
    run().updateAttributes('figure', attrs).run();

  return (
    <div className="border-line bg-ground text-meta max-lg:border-t lg:border-b">
      {s.block && (
        <div
          role="toolbar"
          aria-label="Khối đang chọn"
          className="flex [scrollbar-width:none] items-center gap-1 overflow-x-auto border-b border-line px-3"
        >
          {s.block === 'figure' && (
            <>
              {(Object.keys(FIGURE_SIZES) as FigureSize[]).map((size) => (
                <TextButton
                  key={size}
                  pressed={s.size === size}
                  onClick={() => updateFigure({ size })}
                >
                  {FIGURE_SIZES[size]}
                </TextButton>
              ))}
              <TextButton onClick={onDescribe}>{s.hasAlt ? 'Sửa mô tả' : 'Thêm mô tả'}</TextButton>
              <TextButton onClick={() => run().deleteNode('figure').run()}>Xoá hình</TextButton>
            </>
          )}
          {s.block === 'code' && (
            <>
              <select
                aria-label="Ngôn ngữ"
                value={s.language ?? 'plaintext'}
                onChange={(e) =>
                  run().updateAttributes('codeBlock', { language: e.target.value }).run()
                }
                className="min-h-11 bg-ground pr-2 text-field"
              >
                {Object.entries(LANGUAGES).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <TextButton onClick={() => leaveCurrentBlock(editor)}>Viết tiếp bên dưới</TextButton>
            </>
          )}
          {s.block === 'table' && (
            <>
              <TextButton onClick={() => run().addRowAfter().run()}>Thêm hàng</TextButton>
              <TextButton onClick={() => run().addColumnAfter().run()}>Thêm cột</TextButton>
              <TextButton onClick={() => run().deleteRow().run()}>Xoá hàng</TextButton>
              <TextButton onClick={() => run().deleteColumn().run()}>Xoá cột</TextButton>
              <TextButton onClick={() => run().deleteTable().run()}>Xoá bảng</TextButton>
            </>
          )}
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
        <IconButton label="Đậm" pressed={s.bold} onClick={() => run().toggleBold().run()}>
          <b className="font-extrabold">B</b>
        </IconButton>
        <IconButton label="Nghiêng" pressed={s.italic} onClick={() => run().toggleItalic().run()}>
          <i className="font-serif">I</i>
        </IconButton>
        <IconButton label="Câu trích" pressed={s.quote} onClick={() => run().toggleQuote().run()}>
          <span className="relative top-1.5 font-serif text-[30px] leading-none">“</span>
        </IconButton>
        {topic === 'tech' ? (
          <IconButton
            label="Mã trong câu"
            pressed={s.code}
            onClick={() => run().toggleCode().run()}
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
          onClick={() => run().toggleHeading({ level: 2 }).run()}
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
          onClick={() => run().undo().run()}
          className="ml-auto"
        >
          ↶
        </IconButton>
        <IconButton label="Làm lại" disabled={!s.canRedo} onClick={() => run().redo().run()}>
          ↷
        </IconButton>
      </div>
    </div>
  );
}

const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();

interface ToolProps {
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

function IconButton({
  label,
  pressed,
  className = '',
  ...props
}: ToolProps & { label: string; className?: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onPointerDown={keepFocus}
      className={`grid min-h-[50px] min-w-10 flex-none place-items-center text-[17px] disabled:text-line aria-pressed:shadow-[inset_0_-3px_var(--ink)] sm:min-w-[46px] ${className}`}
      {...props}
    />
  );
}

function TextButton({ pressed, ...props }: ToolProps) {
  return (
    <button
      aria-pressed={pressed}
      onPointerDown={keepFocus}
      className="min-h-11 flex-none px-2 whitespace-nowrap underline-offset-6 aria-pressed:font-semibold aria-pressed:underline aria-pressed:decoration-2"
      {...props}
    />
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
