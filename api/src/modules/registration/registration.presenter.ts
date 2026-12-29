import type { Prisma } from '@prisma/client';
import { Day, dayFromDb } from '../../domain/dates';
import { DOCUMENT_KINDS } from '../../domain/registration/codes';
import { Pending, RegistrationFacts, documentApplies, isCourier, nextStepOf, pendingOf, stepsOf } from '../../domain/registration/progress';
import { cityWire } from '../places/places.service';

export const REGISTRATION_INCLUDE = {
  user: { select: { name: true, email: true, whatsapp: true } },
  city: true,
  addressCity: true,
  courier: true,
  documents: true,
} satisfies Prisma.ProfessionalInclude;
export type RegistrationRow = Prisma.ProfessionalGetPayload<{ include: typeof REGISTRATION_INCLUDE }>;

/** Só o que as regras olham: serve para contar os incompletos sem carregar o cadastro inteiro. */
export const FACTS_SELECT = {
  status: true,
  functions: true,
  cpf: true,
  birthDate: true,
  availability: true,
  radiusKm: true,
  pixKeyType: true,
  pixKey: true,
  courier: true,
  documents: { select: { kind: true, status: true, rejectReason: true, note: true } },
} satisfies Prisma.ProfessionalSelect;
type FactsRow = Prisma.ProfessionalGetPayload<{ select: typeof FACTS_SELECT }>;

export function factsOf(row: FactsRow): RegistrationFacts {
  const { courier } = row;
  return {
    status: row.status,
    functions: row.functions,
    cpf: row.cpf,
    birthDate: dayFromDb(row.birthDate),
    slots: row.availability,
    radiusKm: row.radiusKm,
    pixKeyType: row.pixKeyType,
    pixKey: row.pixKey,
    courier: courier && {
      cnhCategory: courier.cnhCategory,
      cnhExpiresOn: dayFromDb(courier.cnhExpiresOn),
      categoryASince: dayFromDb(courier.categoryASince),
      ear: courier.ear,
      courseStatus: courier.courseStatus,
      ownership: courier.motorcycleOwnership,
      ownerAuthorized: courier.ownerAuthorized,
      plateUse: courier.plateUse,
    },
    documents: row.documents.map(({ kind, status, rejectReason, note }) => ({ kind, status, rejectReason, note })),
  };
}

export type Reader = 'professional' | 'staff';

const pendingWire = ({ code, state, blocks, who, step, message, staffMessage }: Pending, reader: Reader) => ({
  code,
  state,
  blocks,
  who,
  step,
  message: reader === 'staff' ? staffMessage : message,
});

/** O corpo de `GET /v1/registration`. A pessoa só vê a pendência que é dela; a equipe vê todas. */
export function registrationWire(row: RegistrationRow, today: Day, reader: Reader) {
  const facts = factsOf(row);
  const pending = pendingOf(facts, today).filter(({ who }) => reader === 'staff' || who === 'professional');
  return {
    id: row.userId,
    status: row.status,
    submitted_at: row.submittedAt?.toISOString() ?? null,
    decided_at: row.decidedAt?.toISOString() ?? null,
    decision_message: row.decisionMessage,
    next_step: nextStepOf(facts),
    steps: stepsOf(facts),
    account: {
      name: row.user.name,
      whatsapp: row.user.whatsapp,
      email: row.user.email,
      cpf: row.cpf,
      cep: row.cep,
      city: cityWire(row.city),
      whatsapp_opt_in: row.whatsappOptIn,
    },
    functions: row.functions,
    personal: personalWire(row),
    license: isCourier(facts) ? licenseWire(row) : null,
    availability: row.availability.length > 0 ? { slots: row.availability, radius_km: isCourier(facts) ? row.radiusKm : null } : null,
    payout: row.pixKey === null ? null : payoutWire(row),
    documents: DOCUMENT_KINDS.flatMap((kind) => row.documents.filter((d) => d.kind === kind && documentApplies(kind, facts))).map((d) => ({
      id: d.id,
      kind: d.kind,
      status: d.status,
      mime_type: d.mimeType,
      size_bytes: d.sizeBytes,
      uploaded_at: d.createdAt.toISOString(),
      reject_reason: d.rejectReason,
      note: d.note,
    })),
    pending: pending.map((p) => pendingWire(p, reader)),
  };
}
export type RegistrationWire = ReturnType<typeof registrationWire>;

/** Nulo até a etapa "Seus dados" ser salva. O CPF e o CEP da criação da conta ficam em `account`. */
function personalWire({ cpf, birthDate, cep, street, number, complement, district, addressCity }: RegistrationRow) {
  if (birthDate === null || addressCity === null) return null;
  return { cpf, birth_date: dayFromDb(birthDate), address: { cep, street, number, complement, district, city: cityWire(addressCity) } };
}

function licenseWire({ courier }: RegistrationRow) {
  if (!courier) return null;
  return {
    cnh_number: courier.cnhNumber,
    cnh_category: courier.cnhCategory,
    cnh_expires_on: dayFromDb(courier.cnhExpiresOn),
    category_a_since: dayFromDb(courier.categoryASince),
    ear: courier.ear,
    course_status: courier.courseStatus,
    motorcycle: {
      ownership: courier.motorcycleOwnership,
      owner_authorized: courier.ownerAuthorized,
      plate_use: courier.plateUse,
      model: courier.motorcycleModel,
      year: courier.motorcycleYear,
      plate: courier.plate,
    },
  };
}

const payoutWire = ({ pixKeyType, pixKey, emergencyName, emergencyPhone }: RegistrationRow) => ({
  pix_key_type: pixKeyType,
  pix_key: pixKey,
  emergency_name: emergencyName,
  emergency_phone: emergencyPhone,
});
