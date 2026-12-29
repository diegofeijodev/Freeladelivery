import { z } from 'zod';

/** Listas e nomes do contrato (docs/contrato-api.md, item 2). O texto de tela de cada código fica só aqui. */
export const JOB_FUNCTIONS = ['courier', 'helper', 'cashier', 'packer'] as const;
export type JobFunction = (typeof JOB_FUNCTIONS)[number];
export const FUNCTION_LABEL: Record<JobFunction, string> = {
  courier: 'Motoboy',
  helper: 'Ajudante',
  cashier: 'Caixa',
  packer: 'Expedição',
};

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export const WEEKDAY_SHORT: Record<Weekday, string> = {
  mon: 'Seg',
  tue: 'Ter',
  wed: 'Qua',
  thu: 'Qui',
  fri: 'Sex',
  sat: 'Sáb',
  sun: 'Dom',
};
export const WEEKDAY_LABEL: Record<Weekday, string> = {
  mon: 'segunda',
  tue: 'terça',
  wed: 'quarta',
  thu: 'quinta',
  fri: 'sexta',
  sat: 'sábado',
  sun: 'domingo',
};

export const PERIODS = ['lunch', 'afternoon', 'dinner', 'late_night'] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABEL: Record<Period, string> = { lunch: 'Almoço', afternoon: 'Tarde', dinner: 'Jantar', late_night: 'Madrugada' };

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

export const CNH_WITH_A = ['A', 'AB', 'AC', 'AD', 'AE'] as const;
export const CNH_WITHOUT_A = ['ACC', 'B', 'C', 'D', 'E'] as const;
export type CnhCategory = (typeof CNH_WITH_A)[number] | (typeof CNH_WITHOUT_A)[number];
export const hasCategoryA = (category: string): boolean => (CNH_WITH_A as readonly string[]).includes(category);

export const EAR_LABEL = { yes: 'Sim', no: 'Não', unknown: 'Não sei' } as const;
export const COURSE_LABEL = {
  approved: 'Fiz e passei na prova',
  awaiting_exam: 'Fiz, mas falta a prova',
  not_done: 'Ainda não fiz',
} as const;
export const OWNERSHIP_LABEL = { own: 'Minha', rented: 'Alugada', borrowed: 'Emprestada' } as const;
export const PLATE_USE_LABEL = { private: 'Particular', commercial: 'De aluguel', unknown: 'Não sei' } as const;
export const PIX_LABEL = { cpf: 'CPF', phone: 'Celular', email: 'E-mail', random: 'Aleatória' } as const;

export const DOCUMENT_KINDS = ['face_photo', 'cnh_digital', 'cnh_front', 'cnh_back', 'crlv', 'course_proof'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
export const DOCUMENT_LABEL: Record<DocumentKind, string> = {
  face_photo: 'Foto do rosto',
  cnh_digital: 'CNH em PDF',
  cnh_front: 'CNH, frente',
  cnh_back: 'CNH, verso',
  crlv: 'Documento da moto (CRLV)',
  course_proof: 'Comprovante do curso',
};
/** No meio da frase: "Falta enviar {isto}." */
export const DOCUMENT_IN_SENTENCE: Record<DocumentKind, string> = {
  face_photo: 'a foto do rosto',
  cnh_digital: 'o PDF da CNH',
  cnh_front: 'a frente da CNH',
  cnh_back: 'o verso da CNH',
  crlv: 'o documento da moto (CRLV)',
  course_proof: 'o comprovante do curso',
};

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
export const REJECT_REASON_LABEL: Record<RejectReason, string> = {
  unreadable: 'Não dá para ler',
  cropped: 'Cortado',
  expired: 'Vencido',
  wrong_document: 'Documento errado',
  screenshot_or_copy: 'Print ou cópia',
  face_mismatch: 'Rosto não confere',
  other: 'Outro motivo',
};
const REJECT_ASK: Record<DocumentKind, string> = { ...DOCUMENT_IN_SENTENCE, face_photo: 'uma foto do rosto', crlv: 'o documento da moto' };
/** O que a pessoa lê sobre o documento recusado: a frase do motivo e, depois, a observação da equipe. */
export function rejectionText(kind: DocumentKind, reason: RejectReason | null, note: string | null): string {
  const phrase: Record<RejectReason, string> = {
    unreadable: 'Não dá para ler. Tire outra foto, com boa luz e sem tremer.',
    cropped: 'Uma parte ficou de fora. Os quatro cantos precisam aparecer.',
    expired: 'Este documento está vencido. Envie o atual.',
    wrong_document: `Este não é o documento pedido aqui. Envie ${REJECT_ASK[kind]}.`,
    screenshot_or_copy: 'É um print ou uma cópia sem todos os dados. Envie o PDF do aplicativo ou uma foto do original.',
    face_mismatch: 'Não conseguimos comparar com a foto da CNH. Envie uma foto nova, de frente e com luz.',
    other: '',
  };
  return [reason && phrase[reason], note].filter(Boolean).join(' ');
}

const functionCode = z.enum(JOB_FUNCTIONS);
const stepCode = z.enum(STEP_CODES);
export const statusCode = z.enum(['draft', 'submitted', 'changes_requested', 'approved', 'rejected']);
const city = z.object({ id: z.number(), name: z.string(), state: z.string() });

/** O corpo de `GET /v1/registration` e de todas as rotas que mudam o cadastro. */
export const registrationSchema = z.object({
  id: z.string(),
  status: statusCode,
  submitted_at: z.string().nullable(),
  decided_at: z.string().nullable(),
  decision_message: z.string().nullable(),
  next_step: stepCode.nullable(),
  steps: z.array(z.object({ code: stepCode, done: z.boolean() })),
  account: z.object({
    name: z.string(),
    whatsapp: z.string(),
    email: z.string(),
    cpf: z.string().nullable(),
    cep: z.string().nullable(),
    city,
    whatsapp_opt_in: z.boolean(),
  }),
  functions: z.array(functionCode),
  /** Nulo até a etapa "Seus dados" ser salva. Antes disso, o CPF e o CEP estão em `account`. */
  personal: z
    .object({
      cpf: z.string(),
      birth_date: z.string(),
      address: z.object({
        cep: z.string(),
        street: z.string(),
        number: z.string(),
        complement: z.string().nullable(),
        district: z.string(),
        city,
      }),
    })
    .nullable(),
  license: z
    .object({
      cnh_number: z.string(),
      cnh_category: z.enum([...CNH_WITH_A, ...CNH_WITHOUT_A]),
      cnh_expires_on: z.string(),
      category_a_since: z.string().nullable(),
      ear: z.enum(['yes', 'no', 'unknown']),
      course_status: z.enum(['approved', 'awaiting_exam', 'not_done']),
      motorcycle: z.object({
        ownership: z.enum(['own', 'rented', 'borrowed']),
        owner_authorized: z.boolean().nullable(),
        plate_use: z.enum(['private', 'commercial', 'unknown']),
        model: z.string(),
        year: z.number(),
        plate: z.string(),
      }),
    })
    .nullable(),
  availability: z.object({ slots: z.array(z.string()), radius_km: z.number().nullable() }).nullable(),
  payout: z
    .object({
      pix_key_type: z.enum(['cpf', 'phone', 'email', 'random']),
      pix_key: z.string(),
      emergency_name: z.string(),
      emergency_phone: z.string(),
    })
    .nullable(),
  documents: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(DOCUMENT_KINDS),
      status: z.enum(['sent', 'accepted', 'rejected']),
      mime_type: z.string(),
      size_bytes: z.number(),
      uploaded_at: z.string(),
      reject_reason: z.enum(REJECT_REASONS).nullable(),
      note: z.string().nullable(),
    }),
  ),
  pending: z.array(
    z.object({
      code: z.string(),
      state: z.enum(['incomplete', 'missing', 'rejected', 'waiting', 'unmet', 'to_confirm']),
      blocks: z.enum(['submit', 'approval']),
      who: z.enum(['professional', 'staff']),
      step: stepCode,
      message: z.string(),
    }),
  ),
});
export type Registration = z.infer<typeof registrationSchema>;
export type Pending = Registration['pending'][number];
export type RegistrationDocument = Registration['documents'][number];

export const isCourier = ({ functions }: Pick<Registration, 'functions'>): boolean => functions.includes('courier');
export const findDocument = ({ documents }: Registration, kind: DocumentKind) => documents.find((d) => d.kind === kind);
/** Quais arquivos cada pendência de documento cobre. */
export const DOCUMENTS_OF: Record<string, DocumentKind[]> = {
  'document.face_photo': ['face_photo'],
  'document.cnh': ['cnh_digital', 'cnh_front', 'cnh_back'],
  'document.crlv': ['crlv'],
  'document.course_proof': ['course_proof'],
};
/**
 * Os recusados que a pessoa vê e pode trocar. Um comprovante recusado de quem depois disse que não fez o curso continua guardado,
 * mas não conta: não há mais onde trocar.
 */
export const rejectedDocuments = ({ documents, pending }: Pick<Registration, 'documents' | 'pending'>) =>
  documents.filter((d) => d.status === 'rejected' && pending.some((p) => p.state === 'rejected' && DOCUMENTS_OF[p.code]?.includes(d.kind)));

/** Documentos que esta pessoa pode enviar. O comprovante some para quem ainda não fez o curso. */
export const asksCourseProof = (r: Registration): boolean => isCourier(r) && r.license?.course_status !== 'not_done';
