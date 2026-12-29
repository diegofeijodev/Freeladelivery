import { existsSync } from 'node:fs';
import { z } from 'zod';

/** Vazio conta como ausente: o compose declara `VAR: ${VAR:-}` e o padrão sai daqui. */
const blankAsMissing = (value: unknown) => (value === '' ? undefined : value);
const flag = z.preprocess(blankAsMissing, z.enum(['true', 'false']).default('false')).transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.preprocess(blankAsMissing, z.coerce.number().int().default(3017)),
  DATABASE_URL: z.string().min(1),
  /** Endereço do site: entra nos links de nova senha e é a origem aceita nas escritas com cookie. */
  WEB_URL: z.preprocess(blankAsMissing, z.string().url().default('http://localhost:3027')),
  /** Outras origens aceitas, separadas por vírgula. */
  EXTRA_ORIGINS: z.string().default(''),
  /** Ex.: `.freeladelivery.com.br` quando API e site estiverem em subdomínios. Vazio = só o host da API. */
  COOKIE_DOMAIN: z.preprocess(blankAsMissing, z.string().optional()),
  SESSION_DAYS: z.preprocess(blankAsMissing, z.coerce.number().int().min(1).max(180).default(30)),
  /**
   * De quais endereços a API aceita o IP real de quem chama: IPs, faixas ou `loopback`, `uniquelocal` (rede do Docker),
   * separados por vírgula. Vazio = ninguém. Sem isto atrás de um nginx, todo mundo teria o mesmo IP e o limite de chamadas
   * barraria todos juntos.
   */
  TRUSTED_PROXIES: z.preprocess(blankAsMissing, z.string().optional()),
  /** Pasta dos documentos enviados. Fora do código e nunca servida como arquivo estático. */
  STORAGE_DIR: z.preprocess(blankAsMissing, z.string().default('./storage')),
  /** Zera os limites de chamadas nos testes de ponta a ponta. Recusado em produção. */
  THROTTLE_DISABLED: flag,
});

export type Env = z.infer<typeof schema>;
export const ENV = Symbol('ENV');

/** Lê o `.env` da pasta, se houver. O que já está no ambiente vale mais do que o arquivo. */
export function readEnvFile(path = '.env'): void {
  if (existsSync(path)) process.loadEnvFile(path);
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Configuração de ambiente inválida. ${problems}`);
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.THROTTLE_DISABLED) {
    throw new Error('THROTTLE_DISABLED não pode ser usado em produção.');
  }
  return parsed.data;
}

export const allowedOrigins = (env: Env): string[] =>
  [env.WEB_URL, ...env.EXTRA_ORIGINS.split(',')].map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
