import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Lógica pura e HTML gerado no servidor. Um processo por vez: a máquina de desenvolvimento trava com paralelismo.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  esbuild: { jsx: 'automatic' },
  test: { environment: 'node', include: ['src/**/*.test.ts'], pool: 'forks', poolOptions: { forks: { singleFork: true } } },
});
