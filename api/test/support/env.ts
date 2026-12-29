import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Nunca o banco de desenvolvimento: os testes apagam tudo antes de cada arquivo. */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://delivery:delivery@localhost:5441/delivery_test';
/** Uma pasta por banco: assim dois bancos de teste rodam ao mesmo tempo sem um apagar os arquivos do outro. */
export const TEST_STORAGE = join(tmpdir(), `freela-delivery-e2e${new URL(TEST_DATABASE_URL).pathname.replace('/', '-')}`);
export const WEB = 'http://localhost:3027';
