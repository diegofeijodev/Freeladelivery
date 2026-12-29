import type { FastifyReply } from 'fastify';
import type { Readable } from 'node:stream';

export interface StoredFile {
  name: string;
  mimeType: string;
  size: number;
  content: Readable;
}

/** Documento enviado pela pessoa: nunca fica em cache e nunca roda script, mesmo que o arquivo tente. */
export function sendFile(reply: FastifyReply, file: StoredFile): FastifyReply {
  return reply
    .header('Content-Type', file.mimeType)
    .header('Content-Length', file.size)
    .header('Content-Disposition', `inline; filename="${file.name}"`)
    .header('Cache-Control', 'private, no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .header('Content-Security-Policy', "default-src 'none'; sandbox")
    .send(file.content);
}

export function sendCsv(reply: FastifyReply, name: string, csv: string): FastifyReply {
  return reply
    .header('Content-Type', 'text/csv; charset=utf-8')
    .header('Content-Disposition', `attachment; filename="${name}"`)
    .header('Cache-Control', 'private, no-store')
    .send(csv);
}
