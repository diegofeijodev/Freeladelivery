import { addDays, addYears, brDay, Day, fullYears } from '../dates';
import {
  CONFIRMABLE_REQUIREMENTS,
  CnhCategory,
  ConfirmableRequirement,
  CourseStatus,
  DOCUMENT_RULES,
  DocumentKind,
  DocumentStatus,
  EarAnswer,
  JobFunction,
  MotorcycleOwnership,
  PlateUse,
  RegistrationStatus,
  RejectReason,
  STEP_CODES,
  STEP_LABEL,
  StepCode,
  hasCategoryA,
  rejectionText,
} from './codes';

export interface CourierFacts {
  cnhCategory: CnhCategory;
  cnhExpiresOn: Day;
  categoryASince: Day | null;
  ear: EarAnswer;
  courseStatus: CourseStatus;
  ownership: MotorcycleOwnership;
  ownerAuthorized: boolean | null;
  plateUse: PlateUse;
}

export interface DocumentFacts {
  kind: DocumentKind;
  status: DocumentStatus;
  rejectReason: RejectReason | null;
  note: string | null;
}

/** Só o que as regras olham. Quem monta é o módulo `registration`, a partir do banco. */
export interface RegistrationFacts {
  status: RegistrationStatus;
  functions: JobFunction[];
  cpf: string | null;
  /** Preenchido só quando a etapa de dados pessoais está salva. */
  birthDate: Day | null;
  slots: string[];
  radiusKm: number | null;
  pixKeyType: string | null;
  pixKey: string | null;
  courier: CourierFacts | null;
  documents: DocumentFacts[];
}

export type PendingState = 'incomplete' | 'missing' | 'rejected' | 'waiting' | 'unmet' | 'to_confirm';

export interface Pending {
  code: string;
  state: PendingState;
  blocks: 'submit' | 'approval';
  who: 'professional' | 'staff';
  step: StepCode;
  /** O que a pessoa lê. Vazio quando quem resolve é a equipe. */
  message: string;
  /** O que a equipe lê na ficha. */
  staffMessage: string;
  /** Nome curto, para a coluna "Falta", a planilha e o bloqueio da aprovação. */
  shortName: string;
}

export const isCourier = ({ functions }: Pick<RegistrationFacts, 'functions'>): boolean => functions.includes('courier');

/** Documento de motoboy só conta para quem marcou motoboy. */
export const documentApplies = (kind: DocumentKind, facts: Pick<RegistrationFacts, 'functions'>): boolean =>
  !DOCUMENT_RULES[kind].courierOnly || isCourier(facts);

/** Ninguém tira a categoria A antes dos 18. Falta de uma das datas não é erro. */
export const tooYoungForCategoryA = (birthDate: Day | null, categoryASince: Day | null): boolean =>
  birthDate !== null && categoryASince !== null && fullYears(birthDate, categoryASince) < 18;

const datesDisagree = ({ birthDate, courier }: RegistrationFacts) => tooYoungForCategoryA(birthDate, courier?.categoryASince ?? null);

const EDITING: RegistrationStatus[] = ['draft', 'changes_requested'];

export function stepsOf(facts: RegistrationFacts): { code: StepCode; done: boolean }[] {
  const openDocument = documentPendings(facts).some((p) => p.state === 'missing' || p.state === 'rejected');
  const done: Record<StepCode, boolean> = {
    account: true,
    functions: facts.functions.length > 0,
    personal: facts.birthDate !== null,
    license: facts.courier !== null && !datesDisagree(facts),
    availability: facts.slots.length > 0 && (!isCourier(facts) || facts.radiusKm !== null),
    payout: facts.pixKey !== null,
    documents: !openDocument,
    review: !EDITING.includes(facts.status),
  };
  return STEP_CODES.filter((code) => code !== 'license' || isCourier(facts)).map((code) => ({ code, done: done[code] }));
}

/** Onde a pessoa continua: a primeira etapa em aberto. Nulo quando não há o que ela preencha agora. */
export const nextStepOf = (facts: RegistrationFacts): StepCode | null =>
  EDITING.includes(facts.status) ? (stepsOf(facts).find((step) => !step.done)?.code ?? null) : null;

/** Tudo que falta, na ordem em que aparece na tela: etapas, documentos e requisitos. */
export const pendingOf = (facts: RegistrationFacts, today: Day): Pending[] => [
  ...stepPendings(facts),
  ...documentPendings(facts),
  ...requirementPendings(facts, today),
];

const DATA_STEPS: StepCode[] = ['functions', 'personal', 'license', 'availability', 'payout'];

function stepPendings(facts: RegistrationFacts): Pending[] {
  return stepsOf(facts)
    .filter(({ code, done }) => !done && DATA_STEPS.includes(code))
    .map(({ code }) => ({
      code: `step.${code}`,
      state: 'incomplete',
      blocks: 'submit',
      who: 'professional',
      step: code,
      message:
        code === 'license' && datesDisagree(facts)
          ? 'Confira a data da categoria A: nela você ainda não tinha 18 anos.'
          : `Falta preencher "${STEP_LABEL[code]}".`,
      staffMessage: `Etapa "${STEP_LABEL[code]}" incompleta`,
      shortName: STEP_LABEL[code],
    }));
}

type DocumentGap = Pick<Pending, 'state' | 'message' | 'staffMessage'>;

function documentPendings(facts: RegistrationFacts): Pending[] {
  const found = (kind: DocumentKind) => facts.documents.find((d) => d.kind === kind);
  const list: Pending[] = [];
  const add = (code: string, shortName: string, gap: DocumentGap | null) => {
    if (gap)
      list.push({
        code,
        blocks: 'approval',
        who: gap.state === 'waiting' ? 'staff' : 'professional',
        step: 'documents',
        shortName,
        ...gap,
      });
  };

  add(
    'document.face_photo',
    'foto do rosto',
    singleGap(found('face_photo'), 'Falta enviar a foto do rosto.', 'foto do rosto', 'a foto do rosto'),
  );
  if (!isCourier(facts)) return list;

  add('document.cnh', 'CNH', cnhGap(found('cnh_digital'), found('cnh_front'), found('cnh_back')));
  add('document.crlv', 'CRLV', singleGap(found('crlv'), 'Falta enviar o documento da moto (CRLV).', 'CRLV', 'o CRLV'));
  // Quem ainda não fez o curso não tem comprovante para mandar: fica só a pendência do curso.
  if (facts.courier && facts.courier.courseStatus !== 'not_done') {
    const proof = singleGap(
      found('course_proof'),
      'Falta enviar o comprovante do curso.',
      'comprovante do curso',
      'o comprovante do curso',
    );
    add('document.course_proof', 'comprovante do curso', proof);
  }
  return list;
}

function singleGap(document: DocumentFacts | undefined, missing: string, name: string, withArticle: string): DocumentGap | null {
  if (!document) return { state: 'missing', message: missing, staffMessage: `Falta ${name}` };
  if (document.status === 'rejected') return rejectedGap(document);
  if (document.status === 'sent') return { state: 'waiting', message: '', staffMessage: `Conferir ${withArticle}` };
  return null;
}

function rejectedGap({ kind, rejectReason, note }: DocumentFacts): DocumentGap {
  const { label } = DOCUMENT_RULES[kind];
  const reason = rejectReason ?? 'other';
  const text = rejectionText(kind, reason, note);
  // A frase pronta continua depois dos dois-pontos. O texto que a equipe escreveu fica como está ("CNH de outra pessoa").
  const start = reason === 'other' ? text.charAt(0) : text.charAt(0).toLowerCase();
  return {
    state: 'rejected',
    message: `${label}: ${start}${text.slice(1)}`,
    staffMessage: `${label}: pedimos outro arquivo`,
  };
}

/** A CNH vale em PDF ou em frente e verso. Com os dois caminhos começados, conta o que está mais perto de resolver. */
function cnhGap(digital?: DocumentFacts, front?: DocumentFacts, back?: DocumentFacts): DocumentGap | null {
  const paths: (DocumentGap | null)[] = [];
  if (digital) paths.push(singleGap(digital, '', 'CNH', 'a CNH'));
  if (front || back) paths.push(photosGap(front, back));
  if (paths.length === 0) return { state: 'missing', message: 'Falta enviar a CNH, em PDF ou em foto.', staffMessage: 'Falta CNH' };
  if (paths.includes(null)) return null;
  return paths.find((gap) => gap?.state === 'waiting') ?? paths[0] ?? null;
}

function photosGap(front?: DocumentFacts, back?: DocumentFacts): DocumentGap | null {
  const rejected = [front, back].find((side) => side?.status === 'rejected');
  if (rejected) return rejectedGap(rejected);
  if (!front || !back) {
    const side = front ? 'o verso' : 'a frente';
    return { state: 'missing', message: `Falta ${side} da CNH. Se preferir, envie o PDF.`, staffMessage: `Falta ${side.slice(2)} da CNH` };
  }
  const waiting = front.status === 'sent' || back.status === 'sent';
  return waiting ? { state: 'waiting', message: '', staffMessage: 'Conferir a CNH' } : null;
}

const COURIER_MIN_AGE = 21;
const CATEGORY_A_YEARS = 2;

function requirementPendings(facts: RegistrationFacts, today: Day): Pending[] {
  if (!isCourier(facts)) return [];
  const list: Pending[] = [];
  const unmet = (code: string, step: StepCode, shortName: string, message: string, staffMessage: string) =>
    list.push({ code, state: 'unmet', blocks: 'approval', who: 'professional', step, message, staffMessage, shortName });
  const toConfirm = (code: ConfirmableRequirement, shortName: string, staffMessage: string) =>
    list.push({ code, state: 'to_confirm', blocks: 'approval', who: 'staff', step: 'license', message: '', staffMessage, shortName });

  const { birthDate, courier } = facts;
  if (birthDate && fullYears(birthDate, today) < COURIER_MIN_AGE) {
    const on = brDay(addYears(birthDate, COURIER_MIN_AGE));
    const message = `A lei do motofrete pede 21 anos. Você completa em ${on}. Se quiser outra função agora, tire motoboy em "Sua função".`;
    unmet('requirement.min_age', 'functions', '21 anos', message, `Menos de 21 anos, completa em ${on}`);
  }
  if (!courier) return list;

  if (!hasCategoryA(courier.cnhCategory)) {
    unmet('requirement.cnh_category_a', 'license', 'categoria A', 'Se a categoria está errada no cadastro, corrija.', 'Sem categoria A');
  } else if (courier.categoryASince && fullYears(courier.categoryASince, today) < CATEGORY_A_YEARS) {
    const on = brDay(addYears(courier.categoryASince, CATEGORY_A_YEARS));
    unmet(
      'requirement.category_a_two_years',
      'license',
      '2 anos na A',
      `Você completa em ${on}.`,
      `Menos de 2 anos na A, completa em ${on}`,
    );
  }

  // Data vencida não vira pendência da pessoa: há prorrogação e renovação que só aparece no aplicativo da CNH.
  const expired = courier.cnhExpiresOn < today;
  toConfirm(
    'requirement.cnh_valid',
    'prazo da CNH',
    expired ? 'Data da CNH vencida: conferir no documento' : 'Confirmar que a CNH está no prazo',
  );

  if (courier.ear === 'yes') toConfirm('requirement.ear', 'EAR', 'Confirmar a EAR na CNH');
  else
    unmet(
      'requirement.ear',
      'license',
      'EAR',
      'Peça no Detran do seu estado. Tem uma avaliação psicológica.',
      'Sem EAR, ou a pessoa não sabe',
    );

  if (courier.courseStatus === 'approved') {
    toConfirm('requirement.course', 'curso', 'Confirmar o curso em "Cursos Especializados"');
  } else if (courier.courseStatus === 'awaiting_exam') {
    const message = 'Faça a prova no Detran. Depois, envie a tela "Cursos Especializados" do aplicativo.';
    unmet('requirement.course', 'license', 'curso', message, 'Curso feito, falta a prova ou o registro');
  } else {
    unmet('requirement.course', 'license', 'curso', 'Faça o curso e a prova do Detran.', 'Sem curso');
  }
  return list;
}

/**
 * O que ainda impede aprovar depois do que a equipe confirmou olhando os documentos. A confirmação vale mesmo contra a
 * resposta da pessoa ("não sei" para a EAR). A exceção é o curso não feito: não existe comprovante para olhar.
 */
export function approvalBlockers(facts: RegistrationFacts, confirmed: string[], today: Day): Pending[] {
  const courseNotDone = facts.courier?.courseStatus === 'not_done';
  const settled = CONFIRMABLE_REQUIREMENTS.filter((code) => confirmed.includes(code) && !(code === 'requirement.course' && courseNotDone));
  return pendingOf(facts, today).filter(({ code }) => !(settled as string[]).includes(code));
}

/** "CRLV, conferir CNH, confirmar EAR". */
export const blockerNames = (pendings: Pending[]): string =>
  pendings
    .map(({ state, shortName }) =>
      state === 'waiting' ? `conferir ${shortName}` : state === 'to_confirm' ? `confirmar ${shortName}` : shortName,
    )
    .join(', ');

/** Só o que depende da pessoa, para a coluna "Falta" da planilha. */
export function missingNames(pendings: Pending[]): string {
  const names = pendings.filter((p) => p.who === 'professional').map((p) => p.shortName);
  const text = names.join(', ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Nada';
}

export interface Warning {
  code: string;
  message: string;
}

const WARN_BEFORE_DAYS = 30;

/** Avisos para a equipe. Não impedem a aprovação. */
export function warningsOf(facts: RegistrationFacts, today: Day): Warning[] {
  const list: Warning[] = [];
  const courier = isCourier(facts) ? facts.courier : null;
  if (courier?.plateUse === 'private') {
    list.push({
      code: 'warning.plate_not_commercial',
      message: 'Placa particular. Decisão do jurídico pendente, então não recuse por isso.',
    });
  }
  if (courier?.plateUse === 'unknown') {
    const message = 'A pessoa não sabe se a placa é particular ou de aluguel. Veja no documento da moto.';
    list.push({ code: 'warning.plate_not_commercial', message });
  }
  if (courier && courier.ownership !== 'own' && courier.ownerAuthorized === false) {
    const kind = courier.ownership === 'rented' ? 'alugada' : 'emprestada';
    list.push({
      code: 'warning.owner_not_authorized',
      message: `Moto ${kind}. A pessoa disse que o dono não autorizou o uso para entregas.`,
    });
  }
  if (facts.pixKeyType === 'cpf' && facts.cpf && facts.pixKey !== facts.cpf) {
    list.push({ code: 'warning.pix_cpf_mismatch', message: 'A chave Pix é um CPF diferente do cadastro. Confirme com a pessoa.' });
  }
  if (courier && courier.cnhExpiresOn >= today && courier.cnhExpiresOn <= addDays(today, WARN_BEFORE_DAYS)) {
    list.push({ code: 'warning.cnh_expires_soon', message: `A CNH vence em ${brDay(courier.cnhExpiresOn)}, dentro de 30 dias.` });
  }
  return list;
}
