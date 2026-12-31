import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { MarkedTitle } from '@/shared/ui/MarkedTitle';
import { dropCapClass, dropCapOf } from './dropCap';
import { LANGUAGES } from './languages';
import { plainText, safeImage, safeLink, type ArticleNode } from './types';

interface Props {
  doc: ArticleNode;
  /** Enlarge the first letter. Off by default; literature turns it on. */
  dropCap?: boolean;
  /** Level of headings inside the article: 2 under a page title, 3 under a chapter title. */
  headingLevel?: 2 | 3;
  /** Number of the first note: chapters continue counting. */
  firstNote?: number;
}

/** Read-only article. It does not load the editor, so readers never download it. */
export function Article({ doc, dropCap = false, headingLevel = 2, firstNote = 1 }: Props) {
  const blocks = useMemo(() => {
    const list = [...(doc.content ?? [])];

    while (list.length && isEmpty(list[list.length - 1])) {
      list.pop();
    }

    return list;
  }, [doc]);

  return (
    <div className="prose">
      {blocks.map((block, i) => (
        <Block
          key={i}
          node={block}
          dropCap={dropCap && i === 0}
          headingLevel={headingLevel}
          firstNote={firstNote + countNotes(blocks.slice(0, i))}
        />
      ))}
    </div>
  );
}

export const countNotes = (nodes: ArticleNode[] = []): number => nodes.flatMap(notesIn).length;

const isEmpty = (node: ArticleNode) => node.type === 'paragraph' && !node.content?.length;

const notesIn = (node: ArticleNode): ArticleNode[] =>
  node.type === 'note' ? [node] : (node.content ?? []).flatMap(notesIn);

interface BlockProps {
  node: ArticleNode;
  dropCap?: boolean;
  headingLevel: 2 | 3;
  firstNote: number;
}

function Block({ node, dropCap = false, headingLevel, firstNote }: BlockProps) {
  const children = (nodes = node.content) =>
    nodes?.map((child, i) => (
      <Block
        key={i}
        node={child}
        headingLevel={headingLevel}
        firstNote={firstNote + countNotes(nodes.slice(0, i))}
      />
    ));

  switch (node.type) {
    case 'paragraph':
      return <Paragraph node={node} dropCap={dropCap} firstNote={firstNote} />;
    case 'heading': {
      const Tag = `h${headingLevel}` as const;

      return (
        <Tag>
          <MarkedTitle>{plainText(node)}</MarkedTitle>
        </Tag>
      );
    }
    case 'quote':
      return <Quote node={node} />;
    case 'figure':
      return <Figure node={node} />;
    case 'codeBlock':
      return <CodeBlock node={node} />;
    case 'horizontalRule':
      return <hr />;
    case 'bulletList':
      return <ul>{children()}</ul>;
    case 'orderedList':
      return <ol start={Number(node.attrs?.start ?? 1)}>{children()}</ol>;
    case 'listItem':
      return <li>{children()}</li>;
    case 'table':
      return (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Bảng, cuộn ngang được">
          <table>
            <tbody>{children()}</tbody>
          </table>
        </div>
      );
    case 'tableRow':
      return <tr>{children()}</tr>;
    case 'tableHeader':
      return (
        <th colSpan={Number(node.attrs?.colspan ?? 1)} rowSpan={Number(node.attrs?.rowspan ?? 1)}>
          {children()}
        </th>
      );
    case 'tableCell':
      return (
        <td colSpan={Number(node.attrs?.colspan ?? 1)} rowSpan={Number(node.attrs?.rowspan ?? 1)}>
          {children()}
        </td>
      );
    default:
      return null;
  }
}

function Paragraph({
  node,
  dropCap,
  firstNote,
}: {
  node: ArticleNode;
  dropCap: boolean;
  firstNote: number;
}) {
  const [open, setOpen] = useState<number[]>([]);
  const notes = notesIn(node);
  const cap = dropCap ? dropCapOf(plainText(node)) : null;

  const toggle = (n: number) =>
    setOpen((list) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]));

  const paragraph = (
    <p className={cap ? dropCapClass(cap) : undefined}>
      <Inline
        nodes={cap?.quotes ? hangQuotes(node.content!, cap.quotes) : node.content}
        notes={{ first: firstNote, open, toggle }}
      />
    </p>
  );

  if (!notes.length) {
    return paragraph;
  }

  return (
    <div className="noted">
      {paragraph}
      {notes.map((note, i) => (
        <aside key={i} className="note" data-open={open.includes(firstNote + i) || undefined}>
          {String(note.attrs?.text ?? '')}
        </aside>
      ))}
    </div>
  );
}

/** Splits the opening quotation marks off the first text node, so CSS can hang them in the margin. */
function hangQuotes(nodes: ArticleNode[], count: number): ArticleNode[] {
  const [first, ...rest] = nodes;

  if (!first.text) {
    return nodes;
  }

  return [
    { ...first, type: 'openingQuote', text: first.text.slice(0, count) },
    { ...first, text: first.text.slice(count) },
    ...rest,
  ];
}

interface NoteState {
  first: number;
  open: number[];
  toggle: (n: number) => void;
}

function Inline({ nodes = [], notes }: { nodes?: ArticleNode[]; notes?: NoteState }) {
  return nodes.map((node, i) => {
    if (node.type === 'hardBreak') {
      return <br key={i} />;
    }

    if (node.type === 'openingQuote') {
      return (
        <span key={i} className="opening-quote">
          {node.text}
        </span>
      );
    }

    if (node.type === 'note') {
      if (!notes) {
        return null;
      }

      const n = notes.first + countNotes(nodes.slice(0, i));

      return (
        <button
          key={i}
          type="button"
          className="note-ref"
          aria-expanded={notes.open.includes(n)}
          aria-label={`Ghi chú ${n}`}
          onClick={() => notes.toggle(n)}
        >
          {n}
        </button>
      );
    }

    const text = (node.marks ?? []).reduce<ReactNode>((inner, mark) => {
      switch (mark.type) {
        case 'bold':
          return <strong>{inner}</strong>;
        case 'italic':
          return <em>{inner}</em>;
        case 'strike':
          return <s>{inner}</s>;
        case 'code':
          return <code>{inner}</code>;
        case 'link':
          return <a href={safeLink(mark.attrs?.href)}>{inner}</a>;
        default:
          return inner;
      }
    }, node.text);

    return <Fragment key={i}>{text}</Fragment>;
  });
}

function Quote({ node }: { node: ArticleNode }) {
  const source = node.content?.find((n) => n.type === 'quoteSource');

  return (
    <blockquote>
      {node.content
        ?.filter((n) => n.type === 'paragraph' && !isEmpty(n))
        .map((p, i) => (
          <p key={i}>
            <Inline nodes={p.content} />
          </p>
        ))}
      {source?.content?.length ? (
        <footer className="quote-source">
          <Inline nodes={source.content} />
        </footer>
      ) : null}
    </blockquote>
  );
}

function Figure({ node }: { node: ArticleNode }) {
  const src = safeImage(node.attrs?.src);

  if (!src) {
    return null;
  }

  return (
    <figure className="figure" data-size={String(node.attrs?.size ?? 'column')}>
      <img
        src={src}
        alt={String(node.attrs?.alt ?? '')}
        width={Number(node.attrs?.width) || undefined}
        height={Number(node.attrs?.height) || undefined}
        loading="lazy"
      />
      {node.content?.length ? (
        <figcaption>
          <Inline nodes={node.content} />
        </figcaption>
      ) : null}
    </figure>
  );
}

interface HighlightNode {
  type: string;
  value?: string;
  properties?: { className?: string[] };
  children?: HighlightNode[];
}

const renderHighlight = (nodes: HighlightNode[] = []): ReactNode =>
  nodes.map((n, i) =>
    n.type === 'text' ? (
      n.value
    ) : (
      <span key={i} className={n.properties?.className?.join(' ')}>
        {renderHighlight(n.children)}
      </span>
    ),
  );

function CodeBlock({ node }: { node: ArticleNode }) {
  const code = plainText(node);
  const language = String(node.attrs?.language ?? 'plaintext');
  const [highlighted, setHighlighted] = useState<HighlightNode[] | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let current = true;

    // Loaded only when a page has code
    if (language !== 'plaintext') {
      import('./highlight')
        .then(({ lowlight }) => {
          if (current && lowlight.registered(language)) {
            setHighlighted(lowlight.highlight(language, code).children as HighlightNode[]);
          }
        })
        .catch(() => {});
    }

    return () => {
      current = false;
    };
  }, [code, language]);

  const copy = () =>
    navigator.clipboard.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );

  return (
    <div className="code-block">
      <div className="code-header">
        <span>{LANGUAGES[language] ?? language}</span>
        <button type="button" onClick={copy}>
          {copied ? 'Đã chép' : 'Chép'}
        </button>
      </div>
      <pre tabIndex={0}>
        <code>{highlighted ? renderHighlight(highlighted) : code}</code>
      </pre>
    </div>
  );
}
