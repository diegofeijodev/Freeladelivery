import { DocumentKind, JobFunction, RejectReason } from '../codes';
import {
  CourierFacts,
  DocumentFacts,
  RegistrationFacts,
  approvalBlockers,
  blockerNames,
  missingNames,
  nextStepOf,
  pendingOf,
  stepsOf,
  warningsOf,
} from '../progress';

const TODAY = '2026-12-28';

const accepted = (kind: DocumentKind): DocumentFacts => ({ kind, status: 'accepted', rejectReason: null, note: null });
const sent = (kind: DocumentKind): DocumentFacts => ({ ...accepted(kind), status: 'sent' });
const rejected = (kind: DocumentKind, rejectReason: RejectReason, note: string | null = null): DocumentFacts => ({
  kind,
  status: 'rejected',
  rejectReason,
  note,
});

const COURIER: CourierFacts = {
  cnhCategory: 'AB',
  cnhExpiresOn: '2031-05-20',
  categoryASince: '2018-06-02',
  ear: 'yes',
  courseStatus: 'approved',
  ownership: 'own',
  ownerAuthorized: null,
  plateUse: 'commercial',
};

/** Motoboy com tudo certo e conferido, na fila da equipe. */
const facts = (changes: Partial<RegistrationFacts> = {}): RegistrationFacts => ({
  status: 'submitted',
  functions: ['courier'] as JobFunction[],
  cpf: '52998224725',
  birthDate: '1998-03-14',
  slots: ['fri_dinner'],
  radiusKm: 7,
  pixKeyType: 'cpf',
  pixKey: '52998224725',
  courier: COURIER,
  documents: [accepted('face_photo'), accepted('cnh_digital'), accepted('crlv'), accepted('course_proof')],
  ...changes,
});
const courier = (changes: Partial<CourierFacts>) => facts({ courier: { ...COURIER, ...changes } });

const EMPTY = facts({
  status: 'draft',
  functions: [],
  cpf: null,
  birthDate: null,
  slots: [],
  radiusKm: null,
  pixKeyType: null,
  pixKey: null,
  courier: null,
  documents: [],
});

const find = (f: RegistrationFacts, code: string) => pendingOf(f, TODAY).find((p) => p.code === code);
const CONFIRMED = ['requirement.cnh_valid', 'requirement.ear', 'requirement.course'];

describe('etapas', () => {
  it('conta nova continua na escolha da função, e a etapa de CNH só existe para motoboy', () => {
    expect(nextStepOf(EMPTY)).toBe('functions');
    expect(stepsOf(EMPTY).map((s) => s.code)).not.toContain('license');
    expect(stepsOf(facts()).map((s) => s.code)).toEqual([
      'account',
      'functions',
      'personal',
      'license',
      'availability',
      'payout',
      'documents',
      'review',
    ]);
  });
  it('anda na ordem: dados, CNH, horários, Pix, documentos, revisão', () => {
    const draft: RegistrationFacts = { ...EMPTY, functions: ['courier'] };
    expect(nextStepOf(draft)).toBe('personal');
    expect(nextStepOf({ ...draft, birthDate: '1998-03-14' })).toBe('license');
    expect(nextStepOf({ ...draft, birthDate: '1998-03-14', courier: COURIER })).toBe('availability');
    // Nascimento que não combina com a data da categoria A reabre a etapa da CNH.
    expect(nextStepOf({ ...draft, birthDate: '2015-03-14', courier: COURIER })).toBe('license');
    const slots = { ...draft, birthDate: '1998-03-14', courier: COURIER, slots: ['fri_dinner'], radiusKm: 7 };
    expect(nextStepOf(slots)).toBe('payout');
    expect(nextStepOf({ ...slots, pixKey: 'x' })).toBe('documents');
    expect(nextStepOf(facts({ status: 'draft' }))).toBe('review');
  });
  it('quem virou motoboy depois precisa voltar aos horários para dizer a distância', () => {
    expect(nextStepOf(facts({ status: 'draft', radiusKm: null }))).toBe('availability');
    expect(nextStepOf(facts({ status: 'draft', radiusKm: null, functions: ['helper'] }))).toBe('review');
  });
  it.each(['submitted', 'approved', 'rejected'] as const)('em %s não há próxima etapa', (status) => {
    expect(nextStepOf(facts({ status, documents: [] }))).toBeNull();
  });
  it('correção pedida leva ao que está em aberto e, sem nada em aberto, à revisão', () => {
    expect(nextStepOf(facts({ status: 'changes_requested', documents: [] }))).toBe('documents');
    expect(nextStepOf(facts({ status: 'changes_requested' }))).toBe('review');
  });
});

describe('requisitos de motoboy', () => {
  it('21 anos: a véspera não vale, o dia vale', () => {
    expect(find(facts({ birthDate: '2005-12-29' }), 'requirement.min_age')).toMatchObject({
      state: 'unmet',
      who: 'professional',
      message: 'A lei do motofrete pede 21 anos. Você completa em 29/12/2026. Se quiser outra função agora, tire motoboy em "Sua função".',
    });
    expect(find(facts({ birthDate: '2005-12-28' }), 'requirement.min_age')).toBeUndefined();
    expect(find(facts({ birthDate: '2007-01-01', functions: ['helper'] }), 'requirement.min_age')).toBeUndefined();
  });
  it('sem categoria A aparece só a categoria, sem a conta dos 2 anos', () => {
    for (const cnhCategory of ['ACC', 'B', 'E'] as const) {
      const f = courier({ cnhCategory, categoryASince: null });
      expect(find(f, 'requirement.cnh_category_a')?.state).toBe('unmet');
      expect(find(f, 'requirement.category_a_two_years')).toBeUndefined();
    }
  });
  it('2 anos de categoria A, contados dia a dia', () => {
    expect(find(courier({ categoryASince: '2024-12-29' }), 'requirement.category_a_two_years')?.message).toBe(
      'Você completa em 29/12/2026.',
    );
    expect(find(courier({ categoryASince: '2024-12-28' }), 'requirement.category_a_two_years')).toBeUndefined();
  });
  it('CNH vencida nunca vira pendência da pessoa: a equipe confere', () => {
    expect(find(courier({ cnhExpiresOn: '2026-10-01' }), 'requirement.cnh_valid')).toMatchObject({
      state: 'to_confirm',
      who: 'staff',
      staffMessage: 'Data da CNH vencida: conferir no documento',
    });
    expect(find(facts(), 'requirement.cnh_valid')?.staffMessage).toBe('Confirmar que a CNH está no prazo');
  });
  it.each([
    ['yes', 'to_confirm', 'staff'],
    ['no', 'unmet', 'professional'],
    ['unknown', 'unmet', 'professional'],
  ] as const)('EAR "%s" fica %s com %s', (ear, state, who) =>
    expect(find(courier({ ear }), 'requirement.ear')).toMatchObject({ state, who }),
  );
  it.each([
    ['approved', 'to_confirm', 'staff'],
    ['awaiting_exam', 'unmet', 'professional'],
    ['not_done', 'unmet', 'professional'],
  ] as const)('curso "%s" fica %s com %s', (courseStatus, state, who) =>
    expect(find(courier({ courseStatus }), 'requirement.course')).toMatchObject({ state, who }),
  );
});

describe('documentos', () => {
  const docs = (...documents: DocumentFacts[]) => facts({ documents });

  it('ajudante só precisa da foto do rosto', () => {
    const helper = facts({ functions: ['helper'], courier: null, documents: [] });
    expect(pendingOf(helper, TODAY).map((p) => p.code)).toEqual(['document.face_photo']);
  });
  it('quem não fez o curso não recebe cobrança do comprovante', () => {
    expect(find({ ...courier({ courseStatus: 'not_done' }), documents: [] }, 'document.course_proof')).toBeUndefined();
    expect(find({ ...courier({ courseStatus: 'awaiting_exam' }), documents: [] }, 'document.course_proof')?.state).toBe('missing');
  });
  it.each<[string, DocumentFacts[], string | undefined, string | undefined]>([
    ['nada enviado', [], 'missing', 'Falta enviar a CNH, em PDF ou em foto.'],
    ['só a frente', [accepted('cnh_front')], 'missing', 'Falta o verso da CNH. Se preferir, envie o PDF.'],
    ['só o verso', [sent('cnh_back')], 'missing', 'Falta a frente da CNH. Se preferir, envie o PDF.'],
    [
      'frente recusada e sem verso: a recusa vem primeiro',
      [rejected('cnh_front', 'cropped')],
      'rejected',
      'CNH, frente: uma parte ficou de fora. Os quatro cantos precisam aparecer.',
    ],
    ['os dois lados, um por conferir', [accepted('cnh_front'), sent('cnh_back')], 'waiting', ''],
    ['os dois lados conferidos', [accepted('cnh_front'), accepted('cnh_back')], undefined, undefined],
    ['PDF por conferir', [sent('cnh_digital')], 'waiting', ''],
    ['PDF conferido', [accepted('cnh_digital')], undefined, undefined],
    ['PDF recusado, fotos novas por conferir', [rejected('cnh_digital', 'expired'), sent('cnh_front'), sent('cnh_back')], 'waiting', ''],
  ])('CNH: %s', (_, documents, state, message) => {
    const pending = find(docs(...documents), 'document.cnh');
    expect(pending?.state).toBe(state);
    expect(pending?.message).toBe(message);
  });
  it('recusa junta a frase pronta e a observação, e respeita o texto livre da equipe', () => {
    expect(find(docs(rejected('crlv', 'wrong_document', 'Veio a apólice.')), 'document.crlv')?.message).toBe(
      'Documento da moto (CRLV): este não é o documento pedido aqui. Envie o documento da moto. Veio a apólice.',
    );
    expect(find(docs(rejected('face_photo', 'other', 'CNH no lugar do rosto.')), 'document.face_photo')?.message).toBe(
      'Foto do rosto: CNH no lugar do rosto.',
    );
  });
  it('documento por conferir é da equipe e não reabre a etapa', () => {
    const f = facts({
      status: 'changes_requested',
      documents: [sent('face_photo'), sent('cnh_digital'), sent('crlv'), sent('course_proof')],
    });
    expect(
      pendingOf(f, TODAY)
        .filter((p) => p.code.startsWith('document.'))
        .every((p) => p.who === 'staff'),
    ).toBe(true);
    expect(nextStepOf(f)).toBe('review');
  });
});

describe('aprovação', () => {
  it('com tudo certo faltam só as três confirmações da equipe', () => {
    expect(approvalBlockers(facts(), [], TODAY).map((p) => p.code)).toEqual(CONFIRMED);
    expect(approvalBlockers(facts(), CONFIRMED, TODAY)).toEqual([]);
  });
  it('a equipe pode confirmar a EAR de quem respondeu que não sabe', () => {
    expect(approvalBlockers(courier({ ear: 'unknown' }), CONFIRMED, TODAY)).toEqual([]);
    expect(approvalBlockers(courier({ courseStatus: 'awaiting_exam' }), CONFIRMED, TODAY)).toEqual([]);
  });
  it('curso não feito não passa nem com a caixa marcada', () => {
    expect(approvalBlockers(courier({ courseStatus: 'not_done' }), CONFIRMED, TODAY).map((p) => p.code)).toEqual(['requirement.course']);
  });
  it('idade, categoria e tempo de CNH não são confirmáveis', () => {
    const f = { ...courier({ categoryASince: '2026-01-10' }), birthDate: '2006-05-01' };
    const codes = [...CONFIRMED, 'requirement.min_age', 'requirement.category_a_two_years'];
    expect(approvalBlockers(f, codes, TODAY).map((p) => p.code)).toEqual(['requirement.min_age', 'requirement.category_a_two_years']);
  });
  it('nomes curtos do bloqueio e da planilha', () => {
    const f = { ...courier({ courseStatus: 'not_done' }), documents: [accepted('face_photo'), sent('cnh_digital')] };
    const pendings = approvalBlockers(f, [], TODAY);
    expect(blockerNames(pendings)).toBe('conferir CNH, CRLV, confirmar prazo da CNH, confirmar EAR, curso');
    expect(missingNames(pendings)).toBe('CRLV, curso');
    expect(missingNames(approvalBlockers(facts(), [], TODAY))).toBe('Nada');
  });
});

describe('avisos para a equipe', () => {
  const codes = (f: RegistrationFacts) => warningsOf(f, TODAY).map((w) => w.code);
  it('cadastro sem nada estranho não tem aviso', () => expect(codes(facts())).toEqual([]));
  it('placa, dono, Pix e CNH a vencer', () => {
    expect(codes(courier({ plateUse: 'private' }))).toEqual(['warning.plate_not_commercial']);
    expect(codes(courier({ ownership: 'rented', ownerAuthorized: false }))).toEqual(['warning.owner_not_authorized']);
    expect(codes(facts({ pixKey: '11144477735' }))).toEqual(['warning.pix_cpf_mismatch']);
    expect(codes(facts({ pixKeyType: 'phone', pixKey: '+5511987654321' }))).toEqual([]);
  });
  it('vencimento: de hoje até 30 dias', () => {
    expect(codes(courier({ cnhExpiresOn: '2026-12-27' }))).toEqual([]);
    expect(codes(courier({ cnhExpiresOn: '2026-12-28' }))).toEqual(['warning.cnh_expires_soon']);
    expect(codes(courier({ cnhExpiresOn: '2027-01-27' }))).toEqual(['warning.cnh_expires_soon']);
    expect(codes(courier({ cnhExpiresOn: '2027-01-28' }))).toEqual([]);
  });
  it('dado de motoboy não gera aviso para quem não é motoboy', () =>
    expect(codes({ ...courier({ plateUse: 'private' }), functions: ['cashier'] })).toEqual([]));
});
