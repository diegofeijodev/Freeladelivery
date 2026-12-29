import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Nunca o banco de desenvolvimento: os testes apagam tudo antes de cada arquivo. */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://delivery:delivery@localhost:5441/delivery_test';
export const TEST_STORAGE = join(tmpdir(), 'freela-delivery-e2e');
export const WEB = 'http://localhost:3027';
