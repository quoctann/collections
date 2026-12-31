import { Fragment } from 'react';
import { baseLetters, stripDiacritics, toTerms } from '@/shared/lib/text';

/** A title whose diacritics take the colour of the nearest data-topic. Pass `query` to underline matches. */
export function MarkedTitle({ children, query = '' }: { children: string; query?: string }) {
  const terms = toTerms(query);

  return children.split(' ').map((word, i) => {
    const base = baseLetters(word);
    const isMatch = terms.some((t) => stripDiacritics(word).includes(t));

    const marked =
      base === word ? (
        word
      ) : (
        <span className="marked-word" data-base={base}>
          {word}
        </span>
      );

    return (
      <Fragment key={i}>
        {i > 0 && ' '}
        {isMatch ? <span className="border-b-3 border-current">{marked}</span> : marked}
      </Fragment>
    );
  });
}
