import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight';
import { LANGUAGES } from '@/shared/article/languages';

export const CodeBlock = CodeBlockLowlight.extend({
  renderHTML: ({ node }) => [
    'div',
    { class: 'code-block' },
    [
      'div',
      { class: 'code-header', contenteditable: 'false' },
      ['span', LANGUAGES[node.attrs.language] ?? 'Chữ thường'],
    ],
    ['pre', ['code', 0]],
  ],
});
