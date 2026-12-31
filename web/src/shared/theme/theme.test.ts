import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The design tokens are the source; theme.css is written by hand from them. */
interface Tokens {
  color: { tokens: { name: string; value: { light: string; dark: string } }[] };
  type: { groups: { styles: TextStyle[] }[] };
  radius: { tokens: { name: string; value: string }[] };
}

interface TextStyle {
  name: string;
  fontSize: string;
  lineHeight: number;
  fontWeight: number;
  letterSpacing?: string;
}

const tokens = JSON.parse(readFileSync('../docs/design-system/tokens.json', 'utf8')) as Tokens;
const css = readFileSync('src/shared/theme/theme.css', 'utf8');

/** The custom properties declared in the first block that opens with `selector`. */
function declarations(selector: string) {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('}', start));

  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
  );
}

const light = declarations(':root');
const dark = declarations("[data-theme='dark']");
const theme = declarations('@theme inline');

describe('theme.css follows docs/design-system/tokens.json', () => {
  it.each(tokens.color.tokens)('colour $name', ({ name, value }) => {
    expect({ light: light[name], dark: dark[name] }).toEqual(value);
    expect(theme[`color-${name}`]).toBe(`var(--${name})`);
  });

  it('has no colour of its own', () => {
    const names = tokens.color.tokens.map((token) => token.name).sort();

    expect(Object.keys(light).sort()).toEqual(names);
    expect(Object.keys(dark).sort()).toEqual(names);
  });

  it.each(tokens.type.groups.flatMap((group) => group.styles))('text style $name', (style) => {
    const property = `text-${style.name}`;

    expect({
      fontSize: theme[property],
      lineHeight: Number(theme[`${property}--line-height`]),
      fontWeight: Number(theme[`${property}--font-weight`]),
      letterSpacing: theme[`${property}--letter-spacing`],
    }).toEqual({
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      fontWeight: style.fontWeight,
      letterSpacing: style.letterSpacing,
    });
  });

  it('corner of a book', () => {
    const corner = tokens.radius.tokens.find((token) => token.name === 'radius-2');

    expect(theme['radius-2']).toBe(corner?.value);
  });
});
