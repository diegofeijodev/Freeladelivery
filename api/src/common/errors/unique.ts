import { Prisma } from '@prisma/client';

/** Colunas do índice único que recusou a gravação. Nulo quando o erro é outro. */
export function uniqueViolation(error: unknown): string[] | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return null;
  const target = error.meta?.target;
  return Array.isArray(target) ? target.map(String) : [String(target)];
}
