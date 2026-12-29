import { Injectable } from '@nestjs/common';
import type { PricingVersion, User } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import { AppError } from '../../common/errors/app-error';
import { uniqueViolation } from '../../common/errors/unique';
import { body, integer, line } from '../../common/http/fields';
import { MAX_BAND_KM, pricingProblem } from '../../domain/pricing';
import { AuditService } from '../audit/audit.service';

const cents = integer(0, 1_000_000, 'Digite um valor em reais, como 80,00.');
const BANDS_EMPTY = 'Informe pelo menos uma faixa de distância.';

export const pricingBody = body({
  base_version: integer(0, 1_000_000, 'Diga qual versão você está mudando.'),
  shift_hours: integer(1, 12, 'Diga a duração do turno em horas.'),
  arrival_cents: cents,
  app_fee_cents: cents,
  pix_fee_cents: cents,
  insurance_fee_cents: cents,
  bands: z
    .array(body({ max_km: integer(1, MAX_BAND_KM, `Use um número inteiro de 1 a ${MAX_BAND_KM} km.`), cents }), {
      required_error: BANDS_EMPTY,
      invalid_type_error: BANDS_EMPTY,
    })
    .min(1, BANDS_EMPTY)
    .max(10, 'Use no máximo 10 faixas.')
    .superRefine((bands, context) => {
      const message = pricingProblem({ bands: bands.map((b) => ({ maxKm: b.max_km, cents: b.cents })) });
      if (message) context.addIssue({ code: z.ZodIssueCode.custom, message });
    }),
  reason: line(3, 200, 'Escreva o motivo da mudança.'),
});
export type PricingBody = z.infer<typeof pricingBody>;

type WithPublisher = PricingVersion & { publisher: Pick<User, 'name'> | null };

const publicWire = (v: PricingVersion) => ({
  version: v.version,
  published_at: v.createdAt.toISOString(),
  shift_hours: v.shiftHours,
  arrival_cents: v.arrivalCents,
  bands: v.bands,
  app_fee_cents: v.appFeeCents,
  pix_fee_cents: v.pixFeeCents,
  insurance_fee_cents: v.insuranceFeeCents,
});
const staffWire = (v: WithPublisher) => ({ ...publicWire(v), reason: v.reason, published_by: v.publisher?.name ?? null });

/** Dono de `pricing_versions`. Versão publicada nunca muda: o turno do futuro vai apontar para a versão que usou. */
@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async current() {
    return publicWire(await this.prisma.pricingVersion.findFirstOrThrow({ orderBy: { version: 'desc' } }));
  }

  async history() {
    const versions = await this.prisma.pricingVersion.findMany({
      orderBy: { version: 'desc' },
      include: { publisher: { select: { name: true } } },
    });
    const [current, ...history] = versions.map(staffWire);
    return { current, history };
  }

  /** Insere `base_version + 1`. Se outra pessoa publicou antes, ou o botão foi tocado duas vezes, a chave primária recusa. */
  async publish(staffId: string, input: PricingBody) {
    const changed = () => new AppError(409, 'PRICING_CHANGED', 'Os valores mudaram enquanto você editava. Confira a versão atual.');
    try {
      await this.prisma.$transaction(async (tx) => {
        const last = await tx.pricingVersion.aggregate({ _max: { version: true } });
        if (last._max.version !== input.base_version) throw changed();
        const version = input.base_version + 1;
        await tx.pricingVersion.create({
          data: {
            version,
            shiftHours: input.shift_hours,
            arrivalCents: input.arrival_cents,
            bands: input.bands,
            appFeeCents: input.app_fee_cents,
            pixFeeCents: input.pix_fee_cents,
            insuranceFeeCents: input.insurance_fee_cents,
            reason: input.reason,
            publishedBy: staffId,
          },
        });
        await this.audit.record({ action: 'pricing_published', actorId: staffId, subjectId: null, data: { version } }, tx);
      });
    } catch (error) {
      if (uniqueViolation(error)) throw changed();
      throw error;
    }
    return this.history();
  }
}
