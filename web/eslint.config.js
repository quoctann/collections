import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';

const features = readdirSync(fileURLToPath(import.meta.resolve('./src/features')));

/** Imports go one way: app → features → shared, and never from one feature to another. */
const boundary = (files, forbidden, message) => ({
  files: [files],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          { regex: forbidden, message },
          { regex: '^\\.\\./', message: 'Dùng @/ thay cho đường dẫn đi lên thư mục cha.' },
        ],
      },
    ],
    'no-restricted-syntax': [
      'error',
      { selector: `ImportExpression[source.value=/${forbidden.replaceAll('/', '\\/')}/]`, message },
      { selector: 'ImportExpression[source.value=/^\\.\\.\\//]', message: 'Dùng @/ thay cho ../' },
    ],
  },
});

/**
 * AirBnB rules that Prettier does not cover. eslint-config-airbnb itself does not support flat config,
 * so the ones that matter for reading are listed here.
 */
const readable = {
  plugins: { '@stylistic': stylistic },
  rules: {
    curly: ['error', 'all'],
    eqeqeq: ['error', 'always', { null: 'ignore' }],
    'no-nested-ternary': 'error',
    'no-else-return': 'error',
    'prefer-destructuring': ['error', { VariableDeclarator: { object: true } }],
    '@stylistic/lines-between-class-members': 'error',
    // A blank line separates steps: around blocks and functions, after declarations, before return
    '@stylistic/padding-line-between-statements': [
      'error',
      {
        blankLine: 'always',
        prev: '*',
        next: ['return', 'throw', 'block-like', 'function', 'export'],
      },
      { blankLine: 'always', prev: ['block-like', 'function', 'export'], next: '*' },
      { blankLine: 'always', prev: ['const', 'let'], next: '*' },
      { blankLine: 'any', prev: ['const', 'let'], next: ['const', 'let'] },
      { blankLine: 'always', prev: ['multiline-const', 'multiline-let'], next: '*' },
      { blankLine: 'always', prev: '*', next: ['multiline-const', 'multiline-let'] },
      { blankLine: 'any', prev: 'export', next: 'export' },
      { blankLine: 'never', prev: 'case', next: ['case', 'default'] },
    ],
  },
};

export default tseslint.config(
  {
    ignores: ['dist', 'public', 'test-results', 'playwright-report', 'src/shared/api/schema.d.ts'],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  readable,
  { files: ['src/**/*.{ts,tsx}'], languageOptions: { globals: globals.browser } },
  boundary('src/shared/**', '^@/(app|features)(/|$)', 'shared không được import app hay features.'),
  ...features.map((name) =>
    boundary(
      `src/features/${name}/**`,
      `^@/(app|features/(?!${name}/))`,
      'Feature chỉ import shared và chính nó. Cần feature khác thì để app nối vào.',
    ),
  ),
);
