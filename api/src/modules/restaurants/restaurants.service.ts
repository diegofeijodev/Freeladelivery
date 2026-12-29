import { Injectable } from '@nestjs/common';
import type { City, Prisma, RestaurantInterest } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import { notFound } from '../../common/errors/app-error';
import { body, cityId, email, formatted, integer, line, listOf, oneOf, pageQuery } from '../../common/http/fields';
import { auditableFilters, brDateTime } from '../../common/http/filters';
import { isValidCnpj, normalizeCnpj } from '../../domain/cnpj';
import { toCsv } from '../../domain/csv';
import { formatPhone, normalizePhone } from '../../domain/phone';
import {
  JOB_FUNCTIONS,
  JOB_FUNCTION_LABEL,
  RESTAURANT_STATUSES,
  RESTAURANT_STATUS_LABEL,
  WEEKDAYS,
  WEEKDAY_LABEL,
} from '../../domain/registration/codes';
import { searchable, tidy } from '../../domain/text';
import { AuditService } from '../audit/audit.service';
import { PlacesService, cityWire } from '../places/places.service';

export const interestBody = body({
  restaurant_name: line(2, 120, 'Digite o nome do restaurante.'),
  cnpj: formatted('Digite o CNPJ.', 'Confira o CNPJ. Algum número ou letra não bate.', (value) =>
    isValidCnpj(value) ? normalizeCnpj(value) : null,
  ),
  contact_name: line(2, 120, 'Digite seu nome.'),
  whatsapp: formatted('Confira o telefone. Ele precisa ter DDD.', 'Confira o telefone. Ele precisa ter DDD.', normalizePhone),
  email,
  city_id: cityId,
  functions: listOf(JOB_FUNCTIONS, 'Escolha pelo menos uma função.'),
  busy_days: listOf(WEEKDAYS, 'Marque pelo menos um dia.'),
  couriers_per_day: integer(0, 1000, 'Diga quantos motoboys por dia.'),
  website: z.string().max(500).default(''),
}).superRefine(({ functions, couriers_per_day }, context) => {
  if (functions.includes('courier') && couriers_per_day < 1) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['couriers_per_day'], message: 'Diga quantos motoboys por dia.' });
  }
});
export type InterestBody = z.infer<typeof interestBody>;

const filters = {
  status: oneOf(RESTAURANT_STATUSES, 'Situação desconhecida.').optional(),
  city_id: z.coerce.number({ invalid_type_error: 'Cidade desconhecida.' }).int('Cidade desconhecida.').optional(),
  q: line(2, 80, 'Digite pelo menos 2 letras.').optional(),
};
export const interestQuery = body({ ...filters, ...pageQuery });
export const interestExportQuery = body(filters);
export type InterestFilters = z.infer<typeof interestExportQuery>;
export type InterestQuery = z.infer<typeof interestQuery>;

export const interestPatch = body({
  status: oneOf(RESTAURANT_STATUSES, 'Situação desconhecida.').optional(),
  note: z
    .string()
    .max(1000, 'Use no máximo 1000 letras.')
    .nullable()
    .transform((value) => value?.trim() || null)
    .optional(),
}).refine((patch) => patch.status !== undefined || patch.note !== undefined, 'Mude pelo menos um campo.');
export type InterestPatch = z.infer<typeof interestPatch>;

type Row = RestaurantInterest & { city: City };
const DAY_MS = 24 * 60 * 60_000;
const NEWEST = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.RestaurantInterestOrderByWithRelationInput[];

const interestWire = (row: Row) => ({
  id: row.id,
  restaurant_name: row.restaurantName,
  cnpj: row.cnpj,
  contact_name: row.contactName,
  whatsapp: row.whatsapp,
  email: row.email,
  city: cityWire(row.city),
  functions: row.functions,
  busy_days: row.busyDays,
  couriers_per_day: row.couriersPerDay,
  status: row.status,
  note: row.note,
  created_at: row.createdAt.toISOString(),
  updated_at: row.updatedAt.toISOString(),
});

function whereOf({ status, city_id, q }: InterestFilters): Prisma.RestaurantInterestWhereInput {
  const cnpj = q && normalizeCnpj(q);
  const name = q && searchable(q);
  const either: Prisma.RestaurantInterestWhereInput[] = [];
  if (name) either.push({ searchName: { contains: name } });
  if (cnpj) either.push({ cnpj: { contains: cnpj } });
  return { status, cityId: city_id, ...(q && { OR: either }) };
}

/** Dono de `restaurant_interests`. O contato entra sem conta, e a equipe acompanha. */
@Injectable()
export class RestaurantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly places: PlacesService,
    private readonly audit: AuditService,
  ) {}

  /** Robô e repetição recebem a mesma resposta de quem gravou: não há o que aprender tentando de novo. */
  async add({ website, ...input }: InterestBody): Promise<void> {
    if (website.trim()) return;
    await this.places.requireCity(input.city_id);
    const since = new Date(Date.now() - DAY_MS);
    const repeated = await this.prisma.restaurantInterest.count({
      where: { cnpj: input.cnpj, whatsapp: input.whatsapp, createdAt: { gte: since } },
    });
    if (repeated > 0) return;
    await this.prisma.restaurantInterest.create({
      data: {
        restaurantName: input.restaurant_name,
        searchName: searchable(tidy(`${input.restaurant_name} ${input.contact_name}`)),
        cnpj: input.cnpj,
        contactName: input.contact_name,
        whatsapp: input.whatsapp,
        email: input.email,
        cityId: input.city_id,
        functions: input.functions,
        busyDays: input.busy_days,
        couriersPerDay: input.functions.includes('courier') ? input.couriers_per_day : 0,
      },
    });
  }

  async list({ page, page_size, ...rest }: InterestQuery) {
    const where = whereOf(rest);
    const [total, rows] = await Promise.all([
      this.prisma.restaurantInterest.count({ where }),
      this.prisma.restaurantInterest.findMany({
        where,
        include: { city: true },
        orderBy: NEWEST,
        skip: (page - 1) * page_size,
        take: page_size,
      }),
    ]);
    return { items: rows.map(interestWire), total, page, page_size };
  }

  async update(staffId: string, id: string, { status, note }: InterestPatch) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.restaurantInterest.findUnique({ where: { id } });
      if (!current) throw notFound();
      const row = await tx.restaurantInterest.update({ where: { id }, data: { status, note }, include: { city: true } });
      // O texto da observação fica só na tabela do restaurante: esta linha não some quando o contato é apagado.
      const data = { ...(status && { status }), note_changed: note !== undefined && note !== current.note };
      await this.audit.record({ action: 'restaurant_updated', actorId: staffId, subjectId: id, data }, tx);
      return interestWire(row);
    });
  }

  async export(staffId: string, query: InterestFilters): Promise<string> {
    const rows = await this.prisma.restaurantInterest.findMany({ where: whereOf(query), include: { city: true }, orderBy: NEWEST });
    await this.audit.record({
      action: 'restaurants_exported',
      actorId: staffId,
      subjectId: null,
      data: auditableFilters(query, rows.length),
    });
    const header = ['Restaurante', 'CNPJ', 'Responsável', 'Telefone', 'E-mail', 'Cidade', 'UF', 'Funções', 'Dias de movimento'];
    return toCsv(
      [...header, 'Motoboys por dia', 'Situação', 'Observação', 'Criado em'],
      rows.map((r) => [
        r.restaurantName,
        `${r.cnpj.slice(0, 2)}.${r.cnpj.slice(2, 5)}.${r.cnpj.slice(5, 8)}/${r.cnpj.slice(8, 12)}-${r.cnpj.slice(12)}`,
        r.contactName,
        formatPhone(r.whatsapp),
        r.email,
        r.city.name,
        r.city.state,
        r.functions.map((f) => JOB_FUNCTION_LABEL[f]).join(', '),
        r.busyDays.map((d) => WEEKDAY_LABEL[d]).join(', '),
        r.couriersPerDay,
        RESTAURANT_STATUS_LABEL[r.status],
        r.note,
        brDateTime(r.createdAt),
      ]),
    );
  }
}
