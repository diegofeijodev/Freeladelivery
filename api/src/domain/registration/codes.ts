/** Listas fechadas do contrato (docs/contrato-api.md, item 2) e o nome de cada código em português. */

export const JOB_FUNCTIONS = ['courier', 'helper', 'cashier', 'packer'] as const;
export type JobFunction = (typeof JOB_FUNCTIONS)[number];
export const JOB_FUNCTION_LABEL: Record<JobFunction, string> = {
  courier: 'Motoboy',
  helper: 'Ajudante',
  cashier: 'Caixa',
  packer: 'Expedição',
};

export const REGISTRATION_STATUSES = ['draft', 'submitted', 'changes_requested', 'approved', 'rejected'] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];
export const REGISTRATION_STATUS_LABEL: Record<RegistrationStatus, string> = {
  draft: 'Incompleto',
  submitted: 'Em análise',
  changes_requested: 'Precisa corrigir',
  approved: 'Aprovado',
  rejected: 'Recusado',
};

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export const WEEKDAY_LABEL: Record<Weekday, string> = {
  mon: 'Segunda',
  tue: 'Terça',
  wed: 'Quarta',
  thu: 'Quinta',
  fri: 'Sexta',
  sat: 'Sábado',
  sun: 'Domingo',
};

export const SHIFT_PERIODS = ['lunch', 'afternoon', 'dinner', 'late_night'] as const;
export type ShiftPeriod = (typeof SHIFT_PERIODS)[number];
export const SHIFT_PERIOD_LABEL: Record<ShiftPeriod, string> = {
  lunch: 'almoço',
  afternoon: 'tarde',
  dinner: 'jantar',
  late_night: 'madrugada',
};

export type AvailabilitySlot = `${Weekday}_${ShiftPeriod}`;
/** Os 28 horários, na ordem da semana. */
export const AVAILABILITY_SLOTS = WEEKDAYS.flatMap((day) => SHIFT_PERIODS.map((period) => `${day}_${period}` as const));

export const slotLabel = (slot: string): string => {
  const day = slot.slice(0, 3) as Weekday;
  return `${WEEKDAY_LABEL[day]} ${SHIFT_PERIOD_LABEL[slot.slice(4) as ShiftPeriod]}`;
};

export const CNH_CATEGORIES = ['ACC', 'A', 'B', 'C', 'D', 'E', 'AB', 'AC', 'AD', 'AE'] as const;
export type CnhCategory = (typeof CNH_CATEGORIES)[number];
/** ACC é só para ciclomotor: não conta como categoria A. */
export const hasCategoryA = (category: CnhCategory): boolean => category !== 'ACC' && category.startsWith('A');

export const EAR_ANSWERS = ['yes', 'no', 'unknown'] as const;
export type EarAnswer = (typeof EAR_ANSWERS)[number];

export const COURSE_STATUSES = ['approved', 'awaiting_exam', 'not_done'] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

export const MOTORCYCLE_OWNERSHIPS = ['own', 'rented', 'borrowed'] as const;
export type MotorcycleOwnership = (typeof MOTORCYCLE_OWNERSHIPS)[number];

export const PLATE_USES = ['private', 'commercial', 'unknown'] as const;
export type PlateUse = (typeof PLATE_USES)[number];

export const DOCUMENT_KINDS = ['face_photo', 'cnh_digital', 'cnh_front', 'cnh_back', 'crlv', 'course_proof'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

interface DocumentRule {
  label: string;
  /** Nome no meio da frase: "Envie {inSentence}." */
  inSentence: string;
  /** Nome do arquivo que a pessoa baixa. Nunca é o que veio do aparelho. */
  fileName: string;
  accepts: 'photo' | 'pdf' | 'photo_or_pdf';
  courierOnly: boolean;
}

export const DOCUMENT_RULES: Record<DocumentKind, DocumentRule> = {
  face_photo: { label: 'Foto do rosto', inSentence: 'uma foto do rosto', fileName: 'foto-do-rosto', accepts: 'photo', courierOnly: false },
  cnh_digital: { label: 'CNH em PDF', inSentence: 'o PDF da CNH', fileName: 'cnh-digital', accepts: 'pdf', courierOnly: true },
  cnh_front: { label: 'CNH, frente', inSentence: 'a frente da CNH', fileName: 'cnh-frente', accepts: 'photo', courierOnly: true },
  cnh_back: { label: 'CNH, verso', inSentence: 'o verso da CNH', fileName: 'cnh-verso', accepts: 'photo', courierOnly: true },
  crlv: {
    label: 'Documento da moto (CRLV)',
    inSentence: 'o documento da moto',
    fileName: 'documento-da-moto',
    accepts: 'photo_or_pdf',
    courierOnly: true,
  },
  course_proof: {
    label: 'Comprovante do curso',
    inSentence: 'o comprovante do curso',
    fileName: 'comprovante-do-curso',
    accepts: 'photo_or_pdf',
    courierOnly: true,
  },
};

export const DOCUMENT_STATUSES = ['sent', 'accepted', 'rejected'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const REJECT_REASONS = [
  'unreadable',
  'cropped',
  'expired',
  'wrong_document',
  'screenshot_or_copy',
  'face_mismatch',
  'other',
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

/** O que a pessoa lê sobre um documento recusado: a frase do motivo e, depois, a observação da equipe. */
export function rejectionText(kind: DocumentKind, reason: RejectReason, note: string | null): string {
  const phrase: Record<RejectReason, string> = {
    unreadable: 'Não dá para ler. Tire outra foto, com boa luz e sem tremer.',
    cropped: 'Uma parte ficou de fora. Os quatro cantos precisam aparecer.',
    expired: 'Este documento está vencido. Envie o atual.',
    wrong_document: `Este não é o documento pedido aqui. Envie ${DOCUMENT_RULES[kind].inSentence}.`,
    screenshot_or_copy: 'É um print ou uma cópia sem todos os dados. Envie o PDF do aplicativo ou uma foto do original.',
    face_mismatch: 'Não conseguimos comparar com a foto da CNH. Envie uma foto nova, de frente e com luz.',
    other: '',
  };
  return [phrase[reason], note].filter(Boolean).join(' ');
}

export const STEP_CODES = ['account', 'functions', 'personal', 'license', 'availability', 'payout', 'documents', 'review'] as const;
export type StepCode = (typeof STEP_CODES)[number];
export const STEP_LABEL: Record<StepCode, string> = {
  account: 'Sua conta',
  functions: 'Sua função',
  personal: 'Seus dados',
  license: 'CNH e moto',
  availability: 'Horários',
  payout: 'Pix e emergência',
  documents: 'Documentos',
  review: 'Revisão',
};

/** Requisitos que uma pessoa da equipe confirma olhando o documento. O sistema aponta, mas não reprova sozinho. */
export const CONFIRMABLE_REQUIREMENTS = ['requirement.cnh_valid', 'requirement.ear', 'requirement.course'] as const;
export type ConfirmableRequirement = (typeof CONFIRMABLE_REQUIREMENTS)[number];

export const RESTAURANT_STATUSES = ['new', 'contacted', 'partner', 'discarded'] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];
export const RESTAURANT_STATUS_LABEL: Record<RestaurantStatus, string> = {
  new: 'Novo',
  contacted: 'Em contato',
  partner: 'Parceiro',
  discarded: 'Sem interesse',
};
