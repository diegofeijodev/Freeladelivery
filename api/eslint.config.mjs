import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import prettier from 'eslint-config-prettier';

const onlyIn = (paths, message) => ({ patterns: [{ group: paths, message }] });

export default [
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },
  {
    files: ['src/**/*.ts', 'test/**/*.ts', 'prisma/**/*.ts'],
    languageOptions: { parser: tsParser, parserOptions: { project: './tsconfig.json' } },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      '@typescript-eslint/no-empty-object-type': 'off',
      eqeqeq: 'error',
    },
  },
  {
    // As regras do produto não sabem que existe banco, rede nem framework.
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        onlyIn(['@nestjs/*', '@prisma/*', 'fastify', '**/common/**', '**/modules/**', '**/ports/**', '**/adapters/**'], 'O domínio não depende de nada de fora.'),
      ],
    },
  },
  {
    // Serviço externo só entra por uma porta; quem liga a porta ao adaptador é o app.module.
    files: ['src/modules/**/*.ts', 'src/common/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', onlyIn(['**/adapters/**'], 'Use a porta em src/ports, não o adaptador.')] },
  },
  prettier,
];
