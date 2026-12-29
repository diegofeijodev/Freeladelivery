import { createHash, randomBytes } from 'node:crypto';

/** 32 bytes aleatórios. Quem recebe guarda o token; o banco guarda só o hash, então cópia do banco não abre sessão. */
export const newToken = (): string => randomBytes(32).toString('base64url');

/** SHA-256 basta aqui: o token já é aleatório, não há senha fraca para adivinhar. */
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export const looksLikeToken = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{43}$/.test(value);
