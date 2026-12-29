import { Throttle } from '@nestjs/throttler';
import { AppError } from '../errors/app-error';

const MINUTE = 60_000;
/** Vale para toda rota que não diz outro número. */
export const DEFAULT_LIMIT = { name: 'default', ttl: MINUTE, limit: 120 };
/** Chamadas por minuto, por IP. */
export const PerMinute = (limit: number) => Throttle({ default: { ttl: MINUTE, limit } });

/** Teto de envios ao mesmo tempo. O arquivo fica inteiro na memória até ser gravado: sem teto, muitos envios lentos derrubam a API. */
export class AtOnce {
  private readonly running: string[] = [];

  constructor(
    private readonly total: number,
    private readonly perPerson: number,
  ) {}

  async run<T>(person: string, job: () => Promise<T>): Promise<T> {
    if (this.running.length >= this.total || this.running.filter((id) => id === person).length >= this.perPerson) {
      throw new AppError(503, 'UPLOAD_BUSY', 'Muitos envios ao mesmo tempo. Espere um pouco e tente de novo.');
    }
    this.running.push(person);
    try {
      return await job();
    } finally {
      this.running.splice(this.running.indexOf(person), 1);
    }
  }
}
