import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/auth.decorators';
import { PrismaService } from '../database/prisma.service';
import { PerMinute } from '../http/limits';

const KEEP_MS = 5000;

@Controller('health')
export class HealthController {
  private last: { at: number; check: Promise<unknown> } | undefined;

  constructor(private readonly prisma: PrismaService) {}

  /** O resultado, bom ou ruim, vale por 5 segundos: a rota é aberta e não pode servir para cansar o banco. */
  @Public()
  @PerMinute(60)
  @Get()
  async check(): Promise<{ status: 'ok' }> {
    if (!this.last || Date.now() - this.last.at > KEEP_MS) {
      this.last = { at: Date.now(), check: this.prisma.$queryRaw`SELECT 1` };
    }
    await this.last.check;
    return { status: 'ok' };
  }
}
