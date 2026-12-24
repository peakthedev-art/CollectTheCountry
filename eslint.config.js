import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

const FONCTIONNALITES = ['packs', 'cartes', 'album', 'jeu', 'quetes', 'succes', 'profil', 'parametres', 'apropos', 'probabilites'];

/** Une fonctionnalité n'importe jamais une autre fonctionnalité (ni app/). */
const frontieresFonctionnalites = FONCTIONNALITES.map((f) => ({
  files: [`src/features/${f}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: [
              ...FONCTIONNALITES.filter((autre) => autre !== f).flatMap((autre) => [
                `@/features/${autre}`,
                `@/features/${autre}/*`,
                `**/features/${autre}`,
                `**/features/${autre}/*`,
              ]),
              '@/app',
              '@/app/*',
              '**/app/*',
            ],
            message: 'Une fonctionnalité ne dépend que de entities/ et shared/.',
          },
        ],
      },
    ],
  },
}));

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'playwright-report', 'test-results', 'public'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2023, globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Leçon Disney : un effet qui renvoie une valeur provoque « destroy is not a function ».
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.name=/^use(Layout)?Effect$/] > ArrowFunctionExpression[expression=true]",
          message: 'Écrire le corps d’un effet entre accolades.',
        },
      ],
    },
  },
  ...frontieresFonctionnalites,
  {
    files: ['src/entities/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@/features/*', '@/app/*', '**/features/*', '**/app/*'], message: 'entities/ ne dépend que de shared/.' }] },
      ],
    },
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@/features/*', '@/app/*', '@/entities/*', '**/features/*', '**/app/*', '**/entities/*'], message: 'shared/ ne dépend de rien dans src/.' }] },
      ],
    },
  },
);
