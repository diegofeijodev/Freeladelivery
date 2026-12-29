import { z } from 'zod';
import { citySchema } from '@/features/places/city';
import { pricingSchema } from '@/features/pricing/shift';
import {
  JOB_FUNCTIONS,
  STEP_LABEL,
  WEEKDAYS,
  registrationSchema,
  statusCode,
  type Pending,
  type StepCode,
} from '@/features/registration/codes';
import { api } from '@/lib/api';

export const REGISTRATION_STATUSES = statusCode.options;
export const RESTAURANT_STATUSES = ['new', 'contacted', 'partner', 'discarded'] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];
export const RESTAURANT_STATUS_LABEL: Record<RestaurantStatus, string> = {
  new: 'Novo',
  contacted: 'Em contato',
  partner: 'Parceiro',
  discarded: 'Sem interesse',
};
export const OPEN_STEPS = [
  'functions',
  'personal',
  'license',
  'availability',
  'payout',
  'documents',
  'review',
] as const satisfies readonly StepCode[];
/** Onde o cadastro incompleto parou, para ler depois de "parou" ou "pararam". */
export const STOPPED: Record<(typeof OPEN_STEPS)[number], string> = {
  functions: 'só com a conta criada',
  personal: 'em seus dados',
  license: 'em CNH e moto',
  availability: 'nos horários',
  payout: 'no Pix e emergência',
  documents: 'nos documentos',
  review: 'antes de tocar em "Enviar cadastro"',
};

const counts = <T extends string>(keys: readonly [T, ...T[]]) =>
  z.object(Object.fromEntries(keys.map((key) => [key, z.number()])) as Record<T, z.ZodNumber>);
const summarySchema = z.object({
  generated_at: z.string(),
  registrations: z.object({
    total: z.number(),
    by_status: counts(REGISTRATION_STATUSES),
    draft_by_step: counts(OPEN_STEPS),
    created_by_day: z.array(z.object({ day: z.string(), count: z.number() })),
  }),
  restaurant_interests: z.object({ total: z.number(), by_status: counts(RESTAURANT_STATUSES) }),
});
export type Summary = z.infer<typeof summarySchema>;
export const fetchSummary = () => api('/v1/staff/summary', summarySchema);

const page = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), total: z.number(), page: z.number(), page_size: z.number() });
const functions = z.array(z.enum(JOB_FUNCTIONS));

const rowSchema = z.object({
  id: z.string(),
  name: z.string(),
  whatsapp: z.string(),
  city: citySchema,
  functions,
  status: statusCode,
  pending: z.array(registrationSchema.shape.pending.element.pick({ code: true, state: true, who: true })),
  created_at: z.string(),
  submitted_at: z.string().nullable(),
});
export type RegistrationRow = z.infer<typeof rowSchema>;
export const registrationPage = page(rowSchema);

export const fileSchema = registrationSchema.extend({
  version: z.number(),
  queue: z.object({ position: z.number(), total: z.number() }).nullable(),
  created_at: z.string(),
  source: z.string().nullable(),
  warnings: z.array(z.object({ code: z.string(), message: z.string() })),
  consents: z.array(z.object({ kind: z.string(), version: z.string().nullable(), granted: z.boolean(), created_at: z.string() })),
  events: z.array(
    z.object({
      id: z.string(),
      action: z.string(),
      actor_name: z.string().nullable(),
      data: z.record(z.unknown()),
      created_at: z.string(),
    }),
  ),
  /** Quantas linhas existem. `events` traz até 100, as mais novas. */
  events_total: z.number(),
});
export type RegistrationFile = z.infer<typeof fileSchema>;

export const interestSchema = z.object({
  id: z.string(),
  restaurant_name: z.string(),
  cnpj: z.string(),
  contact_name: z.string(),
  whatsapp: z.string(),
  email: z.string().nullable(),
  city: citySchema,
  functions,
  busy_days: z.array(z.enum(WEEKDAYS)),
  couriers_per_day: z.number(),
  status: z.enum(RESTAURANT_STATUSES),
  note: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Interest = z.infer<typeof interestSchema>;
export const interestPage = page(interestSchema);

const versionSchema = pricingSchema.extend({ reason: z.string(), published_by: z.string().nullable() });
export type PricingVersion = z.infer<typeof versionSchema>;
export const pricingHistorySchema = z.object({ current: versionSchema, history: z.array(versionSchema) });

const SHORT_NAME: Record<string, string> = {
  'requirement.min_age': '21 anos',
  'requirement.cnh_category_a': 'categoria A',
  'requirement.category_a_two_years': '2 anos na A',
  'requirement.cnh_valid': 'prazo da CNH',
  'requirement.ear': 'EAR',
  'requirement.course': 'curso',
  'document.face_photo': 'foto do rosto',
  'document.cnh': 'CNH',
  'document.crlv': 'CRLV',
  'document.course_proof': 'comprovante do curso',
};
type Item = Pick<Pending, 'code' | 'state' | 'who'>;
const shortName = ({ code }: Item) => SHORT_NAME[code] ?? STEP_LABEL[code.replace('step.', '') as StepCode] ?? code;

/** Coluna "Falta": só o que depende da pessoa. */
export function missingText(pending: readonly Item[]): string {
  const text = pending
    .filter((p) => p.who === 'professional')
    .map(shortName)
    .join(', ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Nada';
}
/** "conferir CNH, confirmar EAR", igual à resposta da API quando a aprovação é barrada. */
export const blockersText = (pending: readonly Item[]): string =>
  pending.map((p) => `${p.state === 'waiting' ? 'conferir ' : p.state === 'to_confirm' ? 'confirmar ' : ''}${shortName(p)}`).join(', ');
