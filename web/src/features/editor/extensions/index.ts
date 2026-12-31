import type { Editor } from '@tiptap/core';
import { TableKit } from '@tiptap/extension-table';
import { Typography } from '@tiptap/extension-typography';
import { Placeholder } from '@tiptap/extensions';
import StarterKit from '@tiptap/starter-kit';
import { lowlight } from '@/shared/article/highlight';
import { CodeBlock } from './codeBlock';
import { DialogueOrList } from './dialogueOrList';
import { DropCap } from './dropCap';
import { Figure } from './figure';
import { Link } from './link';
import { Note } from './note';
import { Quote, QuoteSource } from './quote';

const off = false as const;

function placeholderFor(block: string, isEmptyArticle: boolean) {
  switch (block) {
    case 'quoteSource':
      return 'Nguồn. Bỏ trống nếu là câu của bạn';
    case 'heading':
      return 'Tên mục';
    default:
      return isEmptyArticle ? 'Viết ở đây' : '';
  }
}

export interface ExtensionOptions {
  isLiterature: () => boolean;
  hasDropCap: () => boolean;
  onEditNote: (editor: Editor, pos: number, text: string) => void;
}

export const createExtensions = ({ isLiterature, hasDropCap, onEditNote }: ExtensionOptions) => [
  StarterKit.configure({
    blockquote: false,
    bulletList: false,
    codeBlock: false,
    heading: { levels: [2] },
    link: false,
    underline: false,
    dropcursor: { color: 'var(--ink)', width: 2 },
  }),
  Link,
  DialogueOrList.configure({ isLiterature }),
  CodeBlock.configure({ lowlight, defaultLanguage: 'plaintext' }),
  TableKit.configure({ table: { resizable: false, renderWrapper: true } }),
  // Only quotation marks: "…" becomes “…”
  Typography.configure({
    emDash: off,
    ellipsis: off,
    leftArrow: off,
    rightArrow: off,
    copyright: off,
    trademark: off,
    servicemark: off,
    registeredTrademark: off,
    oneHalf: off,
    plusMinus: off,
    notEqual: off,
    laquo: off,
    raquo: off,
    multiplication: off,
    superscriptTwo: off,
    superscriptThree: off,
    oneQuarter: off,
    threeQuarters: off,
  }),
  Placeholder.configure({
    includeChildren: true,
    showOnlyCurrent: false,
    placeholder: ({ editor, node }) => placeholderFor(node.type.name, editor.isEmpty),
  }),
  Quote,
  QuoteSource,
  Figure,
  Note.configure({ onEdit: onEditNote }),
  DropCap.configure({ isEnabled: hasDropCap }),
];
