import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  prettier,
  {
    languageOptions: {
      parserOptions: {
        project: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/no-explicit-any': 'off', // Allow any for dynamic imports
      '@typescript-eslint/no-unsafe-assignment': 'off', // Allow for dynamic imports
      '@typescript-eslint/no-unsafe-member-access': 'off', // Allow for dynamic imports
      '@typescript-eslint/no-unsafe-call': 'off', // Allow for dynamic imports
      '@typescript-eslint/no-unsafe-argument': 'off', // Allow for flexibility
      '@typescript-eslint/no-unsafe-return': 'off', // Allow for dynamic imports
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-non-null-assertion': 'warn',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/restrict-template-expressions': 'off', // Discord.js uses toString() implicitly
      '@typescript-eslint/no-base-to-string': 'off', // Discord.js handles this
      'no-console': 'off',
      'prefer-const': 'warn',
      'no-var': 'error',
      'no-case-declarations': 'error',
    },
  },
  {
    ignores: ['dist/', 'node_modules/', '*.js', 'coverage/', 'prisma/migrations/'],
  }
);
