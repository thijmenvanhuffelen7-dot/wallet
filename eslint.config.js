// ESLint (flat config) via Expo. Draai met `npm run lint`.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'supabase/**', 'website/**', 'coverage/**', '.expo/**'],
  },
  {
    rules: {
      // Beveiliging: geen eval-achtige constructies in een wallet.
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      // Geheime keys horen nooit in de app; console.log van gevoelige data voorkomen.
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  {
    // TypeScript controleert imports al; deze regel snapt enums in namespace-imports niet (expo-notifications).
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'import/namespace': 'off' },
  },
  {
    files: ['scripts/**', '*.config.js', 'jest.setup.js'],
    languageOptions: { globals: { __dirname: 'readonly', require: 'readonly', module: 'writable', process: 'readonly', console: 'readonly' } },
  },
  {
    files: ['**/__tests__/**', '**/*.test.ts', '**/*.test.tsx', 'scripts/**', 'jest.setup.js'],
    rules: { 'no-console': 'off' },
  },
]);
