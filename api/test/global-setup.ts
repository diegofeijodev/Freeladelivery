import { execFileSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './support/env';

/** Banco só dos testes, criado uma vez. As migrações rodam as mesmas de produção. */
export default async function setup(): Promise<void> {
  const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL };
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env, stdio: 'pipe' });
  execFileSync('npx', ['ts-node', '--transpile-only', 'src/scripts/seed.ts'], { env, stdio: 'pipe' });
}
