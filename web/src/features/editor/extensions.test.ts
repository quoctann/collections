import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { toStoredDoc } from '@/shared/article/storedDoc';
import type { ArticleNode } from '@/shared/article/types';
import { doc, paragraph } from '@/shared/test/fixtures';
import { createExtensions } from './extensions';

let editor: Editor;

afterEach(() => editor.destroy());

function open(content: string | ArticleNode) {
  editor = new Editor({
    extensions: createExtensions({
      isLiterature: () => false,
      hasDropCap: () => false,
      onEditNote: () => {},
    }),
    content,
  });
}

const body = () => toStoredDoc(editor.getJSON() as ArticleNode).content!;

const linksIn = (nodes: ArticleNode[]): unknown[] =>
  nodes.flatMap((n) => [
    ...(n.marks ?? []).filter((m) => m.type === 'link').map((m) => m.attrs?.href),
    ...linksIn(n.content ?? []),
  ]);

const press = (key: string) =>
  editor.view.someProp('handleKeyDown', (handle) =>
    handle(editor.view, new KeyboardEvent('keydown', { key })),
  );

/** Puts the caret right after the first place `text` appears, or at its start. */
function caret(text: string, side: 'before' | 'after' = 'after') {
  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text === text) {
      editor.commands.setTextSelection(side === 'after' ? pos + text.length : pos);
    }
  });
}

describe('pasting from another page', () => {
  it.each(['tel:0900', 'ftp://a.vn/x', 'trang-khac.html', '//a.vn'])(
    'keeps the words but not a link to %s, which the server refuses',
    (href) => {
      open(`<p><a href="${href}">chữ</a></p>`);
      expect(linksIn(body())).toEqual([]);
      expect(editor.getText()).toBe('chữ');
    },
  );
  it.each(['https://a.vn/x', 'mailto:a@b.vn', '/bai-khac'])('keeps a link to %s', (href) => {
    open(`<p><a href="${href}">chữ</a></p>`);
    expect(linksIn(body())).toEqual([href]);
  });
  it('leaves out a picture stored elsewhere and keeps its caption', () => {
    open('<figure><img src="https://a.vn/x.png"><figcaption>Bến sông</figcaption></figure>');
    expect(body().map((n) => n.type)).not.toContain('figure');
    expect(editor.getText()).toContain('Bến sông');
  });
  it('keeps a picture that is already in our storage', () => {
    open('<figure><img src="/media/ab"><figcaption></figcaption></figure>');
    expect(body()[0]).toMatchObject({ type: 'figure', attrs: { src: '/media/ab' } });
  });
});

describe('a quotation', () => {
  const quote = (...lines: ArticleNode[]) =>
    doc({ type: 'quote', content: [...lines, { type: 'quoteSource' }] });

  it('wraps a paragraph and gives it back', () => {
    open(doc(paragraph('Gió')));
    caret('Gió');
    editor.commands.toggleQuote();
    expect(body()[0]).toEqual(quote(paragraph('Gió')).content![0]);
    editor.commands.toggleQuote();
    expect(body()[0]).toEqual(paragraph('Gió'));
  });
  it('Enter starts another line inside it', () => {
    open(quote(paragraph('Gió')));
    caret('Gió');
    press('Enter');
    expect(body()[0].content!.map((n) => n.type)).toEqual([
      'paragraph',
      'paragraph',
      'quoteSource',
    ]);
  });
  it('Enter on an empty last line leaves it', () => {
    open(quote(paragraph('Gió')));
    caret('Gió');
    press('Enter');
    press('Enter');
    expect(body()[0]).toEqual(quote(paragraph('Gió')).content![0]);
    expect(body()[1]).toEqual({ type: 'paragraph' });
    expect(editor.isActive('quote')).toBe(false);
  });
  it('Backspace at its start turns it back into a paragraph', () => {
    open(quote(paragraph('Gió')));
    caret('Gió', 'before');
    press('Backspace');
    expect(body()[0]).toEqual(paragraph('Gió'));
  });
});
