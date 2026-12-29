import bcrypt from 'bcryptjs';

export const PASSWORD_MIN = 8;
/** O bcrypt ignora o que passa de 72 bytes. Letra com acento ocupa 2, por isso a conta é em bytes. */
export const PASSWORD_MAX_BYTES = 72;
const COST = 12;

export const fitsBcrypt = (password: string): boolean => Buffer.byteLength(password, 'utf8') <= PASSWORD_MAX_BYTES;

export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, COST);

let decoy: Promise<string> | undefined;

/**
 * Sem conta (`hash` nulo) compara com um hash qualquer e devolve falso: a resposta demora o mesmo tanto e não revela se o
 * e-mail ou o telefone tem cadastro.
 */
export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  decoy ??= bcrypt.hash('senha-que-ninguem-usa', COST);
  const matches = await bcrypt.compare(password, hash ?? (await decoy));
  return hash !== null && matches;
}
