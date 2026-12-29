import { readdir, rm, stat } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { loadEnv } from '../common/config/env';
import { run } from './context';

/** Envio em andamento grava o arquivo antes da linha: arquivo novo não é tocado. */
const MIN_AGE_MS = 60 * 60_000;

/**
 * Arquivos que estão na pasta e em nenhuma linha do banco (queda no meio de um envio ou de uma exclusão).
 *   npm run storage:orphans              mostra
 *   npm run storage:orphans -- --delete  apaga
 */
run(async (prisma, args) => {
  const root = resolve(loadEnv().STORAGE_DIR);
  const known = new Set((await prisma.document.findMany({ select: { storageKey: true } })).map((d) => d.storageKey));
  const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  let found = 0;
  for (const entry of entries.filter((e) => e.isFile())) {
    const path = join(entry.parentPath, entry.name);
    const key = relative(root, path).split(sep).join('/');
    if (known.has(key) || Date.now() - (await stat(path)).mtimeMs < MIN_AGE_MS) continue;
    found += 1;
    if (args.includes('--delete')) await rm(path, { force: true });
    console.log(key);
  }
  console.log(`${found} arquivo(s) sem dono${args.includes('--delete') ? ', apagados' : ''}.`);
});
