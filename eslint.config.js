// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*', 'coverage/*', '.stryker-tmp/*', 'reports/*', '**/*.json'],
  },
  {
    rules: {
      // Raw hex colours belong in design tokens only.
      'no-restricted-syntax': [
        'warn',
        {
          selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
          message: 'Use a colour token from src/design-system/tokens instead of a hex literal.',
        },
      ],
    },
  },
  {
    files: ['src/design-system/tokens/**'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // Security rules (docs/SECURITY_AUDIT.md §7). Core ESLint only, so no extra dependency.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      // Personal records must never reach device logs or crash reporters.
      'no-console': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/temporal-associations', '**/temporal-inference', '**/statistics/dependent'],
              message: 'Research prototype (docs/STATISTICAL_ENGINE_SPEC.md): importing it here puts it in the app bundle.',
            },
          ],
          paths: [
            {
              name: '@react-native-async-storage/async-storage',
              message: 'Unencrypted. Personal data belongs in the SQLCipher database (src/services/database).',
            },
          ],
        },
      ],
    },
  },
  {
    // The prototypes themselves build on each other.
    files: ['src/core/scoring-engine/temporal-inference.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
