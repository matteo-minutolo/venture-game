import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const notDeterministic = 'The engine must be deterministic: use the seeded generator and the in-game calendar.';
const noDom = 'The engine must not depend on the browser.';

export default defineConfig(
  globalIgnores(['dist', 'test-results', 'playwright-report', '.superpowers']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'window', message: noDom },
        { name: 'document', message: noDom },
        { name: 'performance', message: notDeterministic },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: notDeterministic },
        { object: 'Date', property: 'now', message: notDeterministic },
        { object: 'globalThis', property: 'window', message: noDom },
        { object: 'globalThis', property: 'document', message: noDom },
        { object: 'globalThis', property: 'performance', message: notDeterministic },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: notDeterministic },
        { selector: "CallExpression[callee.name='Date']", message: notDeterministic },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/ui', '**/ui/**', '**/worker', '**/worker/**', '**/storage', '**/storage/**'],
              message: 'The engine must not import from the UI, worker or storage layers.',
            },
          ],
        },
      ],
    },
  },
);
