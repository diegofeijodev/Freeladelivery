import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StorageFull, StoredFileMissing } from '../../ports/document-storage';
import { DiskDocumentStorage } from '../disk-document-storage';

describe('armazenamento em disco', () => {
  let folder: string;
  let storage: DiskDocumentStorage;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'delivery-storage-'));
    storage = new DiskDocumentStorage(folder);
  });
  afterEach(() => rm(folder, { recursive: true, force: true }));

  const read = async (key: string) => {
    const chunks: Buffer[] = [];
    for await (const chunk of await storage.open(key)) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString();
  };

  it('guarda, lê e apaga, sem deixar arquivo temporário', async () => {
    await storage.put('u1/cnh.jpg', Buffer.from('conteudo'));
    expect(await read('u1/cnh.jpg')).toBe('conteudo');
    expect(await readdir(join(folder, 'u1'))).toEqual(['cnh.jpg']);
    await storage.remove('u1/cnh.jpg');
    await expect(storage.open('u1/cnh.jpg')).rejects.toBeInstanceOf(StoredFileMissing);
    await expect(storage.remove('u1/cnh.jpg')).resolves.toBeUndefined();
  });
  it('só o dono do processo lê o arquivo', async () => {
    await storage.put('u1/a.jpg', Buffer.from('x'));
    expect((await stat(join(folder, 'u1/a.jpg'))).mode & 0o777).toBe(0o600);
  });
  it('com pouco espaço livre, recusa antes de gravar', async () => {
    const full = new DiskDocumentStorage(folder, Number.MAX_SAFE_INTEGER);
    await expect(full.put('u1/a.jpg', Buffer.from('x'))).rejects.toBeInstanceOf(StorageFull);
    expect(await readdir(join(folder, 'u1'))).toEqual([]);
  });
  it.each(['../fora.jpg', '/etc/passwd', 'u1/../../fora.jpg'])('recusa chave que sai da pasta: %s', async (key) => {
    await expect(storage.put(key, Buffer.from('x'))).rejects.toThrow('fora da pasta');
  });
});
