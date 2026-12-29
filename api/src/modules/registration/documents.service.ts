import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Document, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError, notFound } from '../../common/errors/app-error';
import { StoredFile } from '../../common/http/file-response';
import { FILE_TYPES, FileType, sniffFileType } from '../../domain/file-type';
import { DOCUMENT_RULES, DocumentKind } from '../../domain/registration/codes';
import { documentApplies } from '../../domain/registration/progress';
import { uuidv7 } from '../../domain/uuid';
import { DOCUMENT_STORAGE, DocumentStorage, StorageFull, StoredFileMissing } from '../../ports/document-storage';
import { RegistrationWire } from './registration.presenter';
import { RegistrationService, notCourier, registrationRejected } from './registration.service';

const CNH_PHOTOS: DocumentKind[] = ['cnh_front', 'cnh_back'];

function requireAccepted(kind: DocumentKind, content: Buffer): FileType {
  if (content.length === 0) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', { file: 'Este arquivo veio vazio. Escolha de novo.' });
  }
  const type = sniffFileType(content);
  const { accepts } = DOCUMENT_RULES[kind];
  if (type === 'application/pdf' && accepts === 'photo') {
    throw new AppError(415, 'UNSUPPORTED_FILE', 'Aqui precisa ser uma foto. Toque em "Tirar foto".');
  }
  if (type === null || (type !== 'application/pdf' && accepts === 'pdf')) {
    throw new AppError(415, 'UNSUPPORTED_FILE', 'Este arquivo não serve. Envie foto JPG ou PNG, ou PDF.');
  }
  return type;
}

/** Dono de `documents` e dos arquivos. Arquivo novo entra antes da linha; o antigo só sai depois. */
@Injectable()
export class DocumentsService {
  private readonly logger = new Logger('Documentos');

  constructor(
    private readonly prisma: PrismaService,
    private readonly registrations: RegistrationService,
    @Inject(DOCUMENT_STORAGE) private readonly storage: DocumentStorage,
  ) {}

  async put(userId: string, kind: DocumentKind, content: Buffer): Promise<RegistrationWire> {
    const mimeType = requireAccepted(kind, content);
    // Confere antes de gravar em disco; `write` confere de novo com a linha travada.
    const row = await this.registrations.load(userId);
    if (row.status === 'rejected') throw registrationRejected();
    if (!documentApplies(kind, row)) throw notCourier();

    const id = uuidv7();
    const storageKey = `${userId}/${id}.${FILE_TYPES[mimeType]}`;
    await this.storage.put(storageKey, content).catch((error: unknown) => {
      if (!(error instanceof StorageFull)) throw error;
      this.logger.error('Disco quase cheio: envio de documento recusado.');
      throw new AppError(503, 'STORAGE_FULL', 'Não conseguimos guardar o arquivo agora. Tente de novo mais tarde.');
    });
    let replaced: Document[] = [];
    try {
      const wire = await this.registrations.write(userId, async (tx, current) => {
        if (!documentApplies(kind, current)) throw notCourier();
        replaced = current.documents.filter((d) => d.kind === kind || this.supersededBy(kind, d, current.documents));
        await this.removeRows(tx, replaced);
        await tx.document.create({ data: { id, userId, kind, storageKey, mimeType, sizeBytes: content.length } });
        return { reviewed: ['documents'] };
      });
      await this.removeFiles(replaced.map((d) => d.storageKey));
      return wire;
    } catch (error) {
      await this.removeFiles([storageKey]);
      throw error;
    }
  }

  async remove(userId: string, kind: DocumentKind): Promise<RegistrationWire> {
    let removed: Document[] = [];
    const wire = await this.registrations.write(userId, async (tx, current) => {
      removed = current.documents.filter((d) => d.kind === kind);
      await this.removeRows(tx, removed);
      return { reviewed: removed.length > 0 ? ['documents'] : [] };
    });
    await this.removeFiles(removed.map((d) => d.storageKey));
    return wire;
  }

  async open(userId: string, kind: DocumentKind): Promise<StoredFile> {
    const document = await this.prisma.document.findUnique({ where: { userId_kind: { userId, kind } } });
    if (!document) throw notFound();
    const { mimeType, sizeBytes, storageKey } = document;
    try {
      const content = await this.storage.open(storageKey);
      return { name: `${DOCUMENT_RULES[kind].fileName}.${FILE_TYPES[mimeType as FileType]}`, mimeType, size: sizeBytes, content };
    } catch (error) {
      if (!(error instanceof StoredFileMissing)) throw error;
      this.logger.error(`Linha sem arquivo: ${storageKey}`);
      throw notFound();
    }
  }

  /** Chaves de todos os arquivos da pessoa. Chamar com o cadastro travado, na exclusão da conta. */
  async keysOf(db: Prisma.TransactionClient, userId: string): Promise<string[]> {
    return (await db.document.findMany({ where: { userId }, select: { storageKey: true } })).map((d) => d.storageKey);
  }

  /** Falha ao apagar não desfaz o que já foi gravado. Fica no log, e `npm run storage:orphans` limpa depois. */
  async removeFiles(keys: string[]): Promise<void> {
    for (const key of keys) {
      try {
        await this.storage.remove(key);
      } catch (error) {
        this.logger.error(`Arquivo não foi apagado: ${key} (${error instanceof Error ? error.name : 'erro'})`);
      }
    }
  }

  private async removeRows(tx: Prisma.TransactionClient, documents: Document[]): Promise<void> {
    if (documents.length > 0) await tx.document.deleteMany({ where: { id: { in: documents.map((d) => d.id) } } });
  }

  /**
   * A CNH vale em PDF ou em duas fotos. Quando o caminho novo fica completo, o outro sai: sobra de documento recusado
   * apareceria para a pessoa como correção pendente, e guardar CNH que ninguém usa é risco à toa.
   */
  private supersededBy(kind: DocumentKind, other: Document, all: Document[]): boolean {
    if (kind === 'cnh_digital') return CNH_PHOTOS.includes(other.kind);
    if (!CNH_PHOTOS.includes(kind) || other.kind !== 'cnh_digital') return false;
    return all.some((d) => d.kind !== kind && CNH_PHOTOS.includes(d.kind) && d.status !== 'rejected');
  }
}
