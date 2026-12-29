import type { Readable } from 'node:stream';

export const DOCUMENT_STORAGE = Symbol('DOCUMENT_STORAGE');

/** Onde ficam os documentos enviados. Hoje disco; S3 quando a hospedagem for decidida. A chave é gerada por nós, nunca pelo usuário. */
export interface DocumentStorage {
  put(key: string, content: Buffer): Promise<void>;
  /** Falha com `StoredFileMissing` se o arquivo não existir. */
  open(key: string): Promise<Readable>;
  /** Apagar o que não existe não é erro. */
  remove(key: string): Promise<void>;
}

export class StoredFileMissing extends Error {
  constructor(key: string) {
    super(`Arquivo não encontrado no armazenamento: ${key}`);
    this.name = 'StoredFileMissing';
  }
}
