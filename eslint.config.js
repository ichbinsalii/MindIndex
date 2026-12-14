// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*', 'coverage/*', '**/*.json'],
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
]);
