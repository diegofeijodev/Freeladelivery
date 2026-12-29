import { Throttle } from '@nestjs/throttler';

const MINUTE = 60_000;
/** Vale para toda rota que não diz outro número. */
export const DEFAULT_LIMIT = { name: 'default', ttl: MINUTE, limit: 120 };
/** Chamadas por minuto, por IP. */
export const PerMinute = (limit: number) => Throttle({ default: { ttl: MINUTE, limit } });
