import globals from 'globals';
export default [
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-const-assign': 'error',
      'valid-typeof': 'error',
      'no-dupe-args': 'error',
      'no-func-assign': 'error',
    },
  },
];
