import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      // A sessão vive em cookie httpOnly. Nada de cadastro ou token no armazenamento do navegador.
      'no-restricted-globals': ['error', { name: 'localStorage', message: 'Dado de cadastro não fica no navegador.' }],
    },
  },
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'e2e/**'] },
];

export default config;
