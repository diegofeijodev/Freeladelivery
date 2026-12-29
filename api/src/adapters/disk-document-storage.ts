import { createReadStream } from 'node:fs';
import { mkdir, open, rename, rm, statfs } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import { DocumentStorage, StorageFull, StoredFileMissing } from '../ports/document-storage';

/** Os documentos dividem o disco com o banco. Disco cheio derruba o banco; documento recusado, a pessoa envia depois. */
const MIN_FREE_BYTES = 2 * 1024 ** 3;

export class DiskDocumentStorage implements DocumentStorage {
  private readonly root: string;

  constructor(
    directory: string,
    private readonly minFreeBytes = MIN_FREE_BYTES,
  ) {
    this.root = resolve(directory);
  }

  async put(key: string, content: Buffer): Promise<void> {
    const target = this.pathOf(key);
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    const { bavail, bsize } = await statfs(this.root);
    if (bavail * bsize < this.minFreeBytes) throw new StorageFull();
    // Grava ao lado e renomeia: queda no meio nunca deixa documento pela metade com nome válido.
    const temporary = `${target}.${randomUUID()}.tmp`;
    const file = await open(temporary, 'wx', 0o600);
    try {
      await file.writeFile(content);
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, target);
  }

  async open(key: string): Promise<Readable> {
    const stream = createReadStream(this.pathOf(key));
    await new Promise<void>((ready, fail) => {
      stream.once('open', () => ready());
      stream.once('error', (error: NodeJS.ErrnoException) => fail(error.code === 'ENOENT' ? new StoredFileMissing(key) : error));
    });
    return stream;
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }

  private pathOf(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error('Chave de armazenamento fora da pasta.');
    return path;
  }
}
