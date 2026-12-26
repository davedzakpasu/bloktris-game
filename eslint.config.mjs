import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactNative from 'eslint-plugin-react-native';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    // Generated or not ours. .claude/ holds worktrees, each a full repo copy.
    ignores: [
      '.claude/',
      '.expo/',
      'android/',
      'design/',
      'dist/',
      'dist-pi/',
      'ios/',
      'res/',
      'server/worker-configuration.d.ts',
      'coverage/',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      react.configs.flat.recommended,
    ],
    plugins: { 'react-native': reactNative },
    languageOptions: {
      globals: { ...globals.es2021, ...globals.node },
    },
    rules: {
      ...reactNative.configs.all.rules,
      'react/react-in-jsx-scope': 'off',
    },
    settings: { react: { version: 'detect' } },
  },
);
