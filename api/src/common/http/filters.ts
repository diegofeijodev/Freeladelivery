import type { Prisma } from '@prisma/client';

/**
 * O que a exportação grava no histórico: os filtros, sem o texto da busca. Ele pode ser um CPF ou um nome, e esta linha não
 * é apagada quando a pessoa exclui a conta.
 */
export function auditableFilters(
  { q, page: _page, page_size: _size, sort: _sort, ...filters }: Record<string, unknown>,
  rows: number,
): Prisma.InputJsonObject {
  const used = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined)) as Prisma.InputJsonObject;
  return { filters: used, ...(q !== undefined && { searched: true }), rows };
}

const SP_DATE_TIME = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
/** "28/12/2026 10:02", no horário de Brasília. */
export const brDateTime = (date: Date | null): string => {
  if (!date) return '';
  const parts = Object.fromEntries(SP_DATE_TIME.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.day}/${parts.month}/${parts.year?.length === 2 ? `20${parts.year}` : parts.year} ${parts.hour}:${parts.minute}`;
};
