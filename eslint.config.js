// ESLint flat config: typescript-eslint rules plus the "pure core" import boundary.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

/**
 * Language 1d: a text says its group where it is defined. `t({ … })` and `tHelp({ … })` say it
 * too; a constant without a type would fit both.
 */
const EN_AND_DE = ":has(> Property[key.name='en']):has(> Property[key.name='de'])";
const UNTYPED = 'VariableDeclarator[id.typeAnnotation=undefined] > ';
const TEXT_WITHOUT_GROUP = {
  selector: [
    `${UNTYPED}ObjectExpression${EN_AND_DE}`,
    `${UNTYPED}:matches(ObjectExpression, ArrayExpression, TSAsExpression) ` +
      `ObjectExpression${EN_AND_DE}:not(CallExpression > ObjectExpression)`,
  ].join(', '),
  message:
    'Give a text its group: UiText or HelpText (UiFn, HelpFn). See docs/language-details.md.',
};

export default tseslint.config(
  { ignores: ['dist/', 'coverage/', 'test-results/', 'playwright-report/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'ExportDefaultDeclaration', message: 'Use named exports only.' },
        TEXT_WITHOUT_GROUP,
      ],
    },
  },
  {
    // Language 1b: a text reaches the document only as `Shown`, through the helpers of
    // `ui/activate.ts` (`ui/devElements.ts` for the English developer tools).
    files: ['src/ui/**/*.ts', 'src/game/**/*.ts'],
    ignores: ['src/ui/activate.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'ExportDefaultDeclaration', message: 'Use named exports only.' },
        TEXT_WITHOUT_GROUP,
        {
          selector:
            'AssignmentExpression[left.property.name=/^(textContent|innerText|innerHTML|placeholder)$/]',
          message: 'Use setText or setPlaceholder of ui/activate.ts with a text in both languages.',
        },
        {
          selector:
            "AssignmentExpression[left.property.name='title'][right.type=/^(Literal|TemplateLiteral)$/][right.value!='']",
          message: 'Use setTitle of ui/activate.ts with a text in both languages.',
        },
        {
          selector:
            "CallExpression[callee.property.name='setAttribute'][arguments.0.value=/^(aria-label|title|placeholder)$/]",
          message: 'Use setLabel or setTitle of ui/activate.ts with a text in both languages.',
        },
      ],
    },
  },
  {
    // Config files of the tools require a default export.
    files: ['*.config.ts', '*.config.js'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // The Pi storage server: Node standard library and its own files only, never `src/`.
    files: ['server/**'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!node:|\\./|\\.\\./).+',
              message: 'The storage server imports only node: modules and its own files.',
            },
            { group: ['**/src/**'], message: 'The storage server must not import from src/.' },
          ],
        },
      ],
    },
  },
  {
    // The game never imports the server; only tests may (they run the real server).
    files: ['src/**'],
    ignores: ['**/*.test.ts', 'src/testing/piHarness.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/server/**'], message: 'src/ must not import server/.' }] },
      ],
    },
  },
  {
    // Pure core: testable in Node, movable to workers later.
    files: [
      'src/world/**',
      'src/player/**',
      'src/util/**',
      'src/text/**',
      'src/actions/**',
      'src/items/**',
      'src/progress/**',
      'src/bot/**',
      'src/combat/**',
      'src/radar/**',
      'src/creatures/**',
      'src/health/**',
      'src/hunting/**',
      'src/enemies/**',
      'src/guards/**',
      'src/scenarios/**',
      'src/story/**',
      'src/save/**',
      'src/bench/**',
      'src/net/**',
      'src/render/textures/tiles.ts',
      'src/render/textures/itemIcons.ts',
      'src/render/textures/cracks.ts',
      'src/render/textures/figureTexture.ts',
      'src/render/textures/creatureTexture.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'three', message: 'The pure core must not import three.' },
            { name: 'peerjs', message: 'The pure core must not import peerjs.' },
          ],
          patterns: [
            { group: ['three/*'], message: 'The pure core must not import three.' },
            { group: ['peerjs/*'], message: 'The pure core must not import peerjs.' },
            { group: ['**/server/**'], message: 'src/ must not import server/.' },
            {
              group: ['**/render/*', '**/ui/*', '**/input/*', '**/game/*', '!**/game/config'],
              message: 'The pure core must not depend on the browser shell.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'No DOM in the pure core.' },
        { name: 'document', message: 'No DOM in the pure core.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded RNG.' },
        { object: 'Date', property: 'now', message: 'Time must come in as a parameter.' },
      ],
    },
  },
  {
    // This test runs the PiStore (shell) against the real server.
    files: ['src/save/routedStore.test.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  prettier,
);
