import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import { body, line, oneOf, pageQuery } from '../../common/http/fields';
import { auditableFilters, brDateTime } from '../../common/http/filters';
import { onlyDigits } from '../../domain/cpf';
import { toCsv } from '../../domain/csv';
import { addDays, brDay, dayFromDb, todaySp } from '../../domain/dates';
import { formatPhone } from '../../domain/phone';
import {
  JOB_FUNCTIONS,
  JOB_FUNCTION_LABEL,
  REGISTRATION_STATUSES,
  REGISTRATION_STATUS_LABEL,
  RESTAURANT_STATUSES,
  STEP_CODES,
  slotLabel,
} from '../../domain/registration/codes';
import { isCourier, missingNames, nextStepOf, pendingOf, warningsOf } from '../../domain/registration/progress';
import { searchable } from '../../domain/text';
import { AccountsService } from '../accounts/accounts.service';
import { AuditService } from '../audit/audit.service';
import { cityWire } from '../places/places.service';
import { FACTS_SELECT, REGISTRATION_INCLUDE, factsOf, registrationWire } from '../registration/registration.presenter';
import { RegistrationService } from '../registration/registration.service';

const OPEN_STEPS = STEP_CODES.filter((step) => step !== 'account') as [string, ...string[]];

const filters = {
  status: z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(oneOf(REGISTRATION_STATUSES, 'Situação desconhecida.')).min(1, 'Situação desconhecida.'))
    .optional(),
  function: oneOf(JOB_FUNCTIONS, 'Função desconhecida.').optional(),
  city_id: z.coerce.number({ invalid_type_error: 'Cidade desconhecida.' }).int('Cidade desconhecida.').optional(),
  next_step: oneOf(OPEN_STEPS, 'Etapa desconhecida.').optional(),
  q: line(2, 80, 'Digite pelo menos 2 letras.').optional(),
  sort: oneOf(['newest', 'oldest_submitted'], 'Ordem desconhecida.').default('newest'),
};
export const listQuery = body({ ...filters, ...pageQuery });
export const exportQuery = body(filters);
export type ListQuery = z.infer<typeof listQuery>;
export type ExportQuery = z.infer<typeof exportQuery>;

const DAYS_IN_CHART = 30;
const STAFF_LINK_HOURS = 24;
const EXPORT_BATCH = 500;
/** A ficha e a pessoa saem de duas consultas. Sem a mesma foto do banco, quem exclui a conta entre uma e outra derruba a lista com 500. */
const ONE_INSTANT = { isolationLevel: 'RepeatableRead' } as const;

const orderOf = (sort: ExportQuery['sort']): Prisma.ProfessionalOrderByWithRelationInput[] =>
  sort === 'newest' ? [{ createdAt: 'desc' }, { userId: 'desc' }] : [{ submittedAt: { sort: 'asc', nulls: 'last' } }, { userId: 'asc' }];

const zeros = <T extends string>(keys: readonly T[]) => Object.fromEntries(keys.map((key) => [key, 0])) as Record<T, number>;

/** Números, listas e ficha para a equipe. Só lê: quem grava é o dono de cada tabela. */
@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registrations: RegistrationService,
    private readonly accounts: AccountsService,
    private readonly audit: AuditService,
  ) {}

  async summary() {
    const today = todaySp();
    const [statuses, drafts, byDay, restaurants] = await Promise.all([
      this.prisma.professional.groupBy({ by: ['status'], _count: { _all: true } }),
      this.draftsByStep(),
      this.prisma.$queryRaw<{ day: string; count: number }[]>`
        SELECT to_char(created_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS day, count(*)::int AS count
        FROM professionals
        WHERE created_at >= (${addDays(today, 1 - DAYS_IN_CHART)}::date)::timestamp AT TIME ZONE 'America/Sao_Paulo'
        GROUP BY 1`,
      this.prisma.restaurantInterest.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    const byStatus = zeros(REGISTRATION_STATUSES);
    for (const { status, _count } of statuses) byStatus[status] = _count._all;
    const draftByStep = zeros(OPEN_STEPS);
    for (const { step } of drafts) draftByStep[step] = (draftByStep[step] ?? 0) + 1;
    const interests = zeros(RESTAURANT_STATUSES);
    for (const { status, _count } of restaurants) interests[status] = _count._all;
    const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

    return {
      generated_at: new Date().toISOString(),
      registrations: {
        total: sum(byStatus),
        by_status: byStatus,
        draft_by_step: draftByStep,
        created_by_day: Array.from({ length: DAYS_IN_CHART }, (_, i) => {
          const day = addDays(today, i - DAYS_IN_CHART + 1);
          return { day, count: byDay.find((row) => row.day === day)?.count ?? 0 };
        }),
      },
      restaurant_interests: { total: sum(interests), by_status: interests },
    };
  }

  async list({ page, page_size, ...query }: ListQuery) {
    const today = todaySp();
    const where = await this.whereOf(query);
    const [total, rows] = await this.prisma.$transaction(
      [
        this.prisma.professional.count({ where }),
        this.prisma.professional.findMany({
          where,
          include: REGISTRATION_INCLUDE,
          orderBy: orderOf(query.sort),
          skip: (page - 1) * page_size,
          take: page_size,
        }),
      ],
      ONE_INSTANT,
    );
    return {
      items: rows.map((row) => ({
        id: row.userId,
        name: row.user.name,
        whatsapp: row.user.whatsapp,
        city: cityWire(row.city),
        functions: row.functions,
        status: row.status,
        pending: pendingOf(factsOf(row), today).map(({ code, state, who }) => ({ code, state, who })),
        created_at: row.createdAt.toISOString(),
        submitted_at: row.submittedAt?.toISOString() ?? null,
      })),
      total,
      page,
      page_size,
    };
  }

  /** A ficha: o cadastro inteiro, com tudo que falta, os avisos, os aceites e o histórico. */
  async file(id: string) {
    const row = await this.registrations.load(id);
    const today = todaySp();
    const [consents, history, queue] = await Promise.all([this.accounts.consentsOf(id), this.audit.listFor(id), this.queueOf(row)]);
    return {
      ...registrationWire(row, today, 'staff'),
      version: row.version,
      queue,
      created_at: row.createdAt.toISOString(),
      source: row.source,
      warnings: warningsOf(factsOf(row), today),
      consents: consents.map(({ kind, version, granted, createdAt }) => ({ kind, version, granted, created_at: createdAt.toISOString() })),
      events: history.events,
      events_total: history.total,
    };
  }

  private async queueOf({ status, submittedAt, userId }: { status: string; submittedAt: Date | null; userId: string }) {
    if (status !== 'submitted' || !submittedAt) return null;
    const waiting: Prisma.ProfessionalWhereInput = { status: 'submitted' };
    const [total, ahead] = await Promise.all([
      this.prisma.professional.count({ where: waiting }),
      this.prisma.professional.count({
        where: { ...waiting, OR: [{ submittedAt: { lt: submittedAt } }, { submittedAt, userId: { lt: userId } }] },
      }),
    ]);
    return { position: ahead + 1, total };
  }

  /** O link aparece só nesta resposta. Fica registrado quem gerou, sem o link. */
  async createPasswordLink(staffId: string, id: string) {
    await this.registrations.load(id);
    return this.prisma.$transaction(async (tx) => {
      const { url, expiresAt } = await this.accounts.createResetLink(id, STAFF_LINK_HOURS, tx);
      await this.audit.record({ action: 'password_link_created', actorId: staffId, subjectId: id }, tx);
      return { url, expires_at: expiresAt.toISOString() };
    });
  }

  /** Sem CPF, Pix, endereço e contato de emergência: planilha baixada sai do nosso controle. */
  async export(staffId: string, query: ExportQuery): Promise<string> {
    const today = todaySp();
    const where = await this.whereOf(query);
    const lines: (string | number | boolean | null)[][] = [];
    // A lista de quem entra é lida uma vez só. Página por posição repetiria ou pularia gente se alguém se cadastrasse no meio.
    const chosen = await this.prisma.professional.findMany({ where, orderBy: orderOf(query.sort), select: { userId: true } });
    for (let start = 0; start < chosen.length; start += EXPORT_BATCH) {
      const ids = chosen.slice(start, start + EXPORT_BATCH).map(({ userId }) => userId);
      const [found] = await this.prisma.$transaction(
        [this.prisma.professional.findMany({ where: { userId: { in: ids } }, include: REGISTRATION_INCLUDE })],
        ONE_INSTANT,
      );
      const byId = new Map(found.map((row) => [row.userId, row]));
      for (const id of ids) {
        const row = byId.get(id);
        if (!row) continue; // Excluiu a conta durante o download.
        const facts = factsOf(row);
        const courier = isCourier(facts) ? row.courier : null;
        lines.push([
          row.user.name,
          formatPhone(row.user.whatsapp),
          row.user.email,
          row.city.name,
          row.city.state,
          row.functions.map((f) => JOB_FUNCTION_LABEL[f]).join(', '),
          REGISTRATION_STATUS_LABEL[row.status],
          missingNames(pendingOf(facts, today)),
          row.availability.map(slotLabel).join(', '),
          isCourier(facts) ? row.radiusKm : null,
          courier?.cnhCategory ?? null,
          courier ? brDay(dayFromDb(courier.cnhExpiresOn)) : null,
          row.whatsappOptIn,
          row.source,
          brDateTime(row.createdAt),
          brDateTime(row.submittedAt),
        ]);
      }
    }
    const data = auditableFilters(query, lines.length);
    await this.audit.record({ action: 'registrations_exported', actorId: staffId, subjectId: null, data });
    const header = [
      'Nome',
      'WhatsApp',
      'E-mail',
      'Cidade',
      'UF',
      'Funções',
      'Situação',
      'Falta',
      'Horários',
      'Distância (km)',
      'Categoria da CNH',
    ];
    return toCsv([...header, 'Validade da CNH', 'Aceita avisos no WhatsApp', 'Origem', 'Criado em', 'Enviado em'], lines);
  }

  /** A etapa de cada incompleto sai da mesma regra que a pessoa vê, e não de uma cópia dela em SQL. */
  private async draftsByStep(): Promise<{ id: string; step: string }[]> {
    const drafts = await this.prisma.professional.findMany({ where: { status: 'draft' }, select: { userId: true, ...FACTS_SELECT } });
    return drafts.map((row) => ({ id: row.userId, step: nextStepOf(factsOf(row)) ?? 'review' }));
  }

  private async whereOf(query: ExportQuery): Promise<Prisma.ProfessionalWhereInput> {
    const { status, city_id, next_step, q } = query;
    const and: Prisma.ProfessionalWhereInput[] = [];
    if (status) and.push({ status: { in: status } });
    if (query.function) and.push({ functions: { has: query.function } });
    if (city_id !== undefined) and.push({ cityId: city_id });
    if (next_step) and.push({ userId: { in: (await this.draftsByStep()).filter((d) => d.step === next_step).map((d) => d.id) } });
    if (q) and.push(searchOf(q));
    return { AND: and };
  }
}

/** Só números (com ou sem pontuação) procura no CPF e no WhatsApp; o resto, no nome e no e-mail. */
function searchOf(q: string): Prisma.ProfessionalWhereInput {
  const digits = onlyDigits(q);
  if (digits && /^[\d\s().+/-]+$/.test(q)) {
    return { OR: [{ cpf: { contains: digits } }, { user: { whatsapp: { contains: digits } } }] };
  }
  const name = searchable(q);
  const either: Prisma.UserWhereInput[] = [{ email: { contains: q.toLowerCase() } }];
  if (name) either.push({ searchName: { contains: name } });
  return { user: { OR: either } };
}
