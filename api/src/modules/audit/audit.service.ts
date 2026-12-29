import { Injectable } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/database/prisma.service';

export interface AuditEntry {
  action: AuditAction;
  /** Nulo quando foi o sistema ou a própria pessoa. */
  actorId: string | null;
  subjectId: string | null;
  /** Sem dado pessoal que não se consiga apagar depois: nada de texto de busca, nome ou documento. */
  data?: Prisma.InputJsonObject;
}

const MAX_EVENTS = 100;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record({ action, actorId, subjectId, data = {} }: AuditEntry, db: Prisma.TransactionClient = this.prisma): Promise<void> {
    await db.auditEvent.create({ data: { action, actorUserId: actorId, subjectId, data } });
  }

  /** As mais novas primeiro, até o limite, e quantas existem: a tela diz quando há mais do que mostra. */
  async listFor(subjectId: string) {
    const [total, events] = await Promise.all([
      this.prisma.auditEvent.count({ where: { subjectId } }),
      this.prisma.auditEvent.findMany({
        where: { subjectId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: MAX_EVENTS,
        include: { actor: { select: { name: true } } },
      }),
    ]);
    const list = events.map(({ id, action, actor, data, createdAt }) => ({
      id,
      action,
      actor_name: actor?.name ?? null,
      data,
      created_at: createdAt.toISOString(),
    }));
    return { total, events: list };
  }

  /** Na exclusão da conta: as linhas ficam, mas sem o texto que a equipe escreveu sobre a pessoa. */
  async forget(db: Prisma.TransactionClient, subjectId: string): Promise<void> {
    await db.auditEvent.updateMany({ where: { subjectId }, data: { data: {} } });
    await this.record({ action: 'account_deleted', actorId: null, subjectId }, db);
  }
}
