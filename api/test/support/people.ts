import { addDays, addYears, todaySp } from '../../src/domain/dates';
import { LEGAL_VERSIONS } from '../../src/domain/legal';
import { JPEG, PASSWORD, PDF, Reply, Server, sessionOf } from './server';

export const JUNDIAI = 3525904;
export const CPFS = ['52998224725', '11144477735', '39053344705', '12345678909'];

let next = 0;

/** CPF inventado, com os dois dígitos certos, diferente a cada número. */
function cpfNumber(n: number): string {
  const digits = [...String(100_000_000 + n)].map(Number);
  for (const size of [9, 10]) {
    const sum = digits.slice(0, size).reduce((total, digit, i) => total + digit * (size + 1 - i), 0);
    digits.push(((sum * 10) % 11) % 10);
  }
  return digits.join('');
}

export const signupInput = (changes: Record<string, unknown> = {}) => {
  next += 1;
  return {
    name: 'João Pereira da Silva',
    cpf: cpfNumber(next),
    whatsapp: `(11) 98${String(next).padStart(3, '0')}-4321`,
    cep: '13201-002',
    email: `pessoa${next}@teste.local`,
    password: PASSWORD,
    accepted_terms_version: LEGAL_VERSIONS.terms,
    accepted_privacy_version: LEGAL_VERSIONS.privacy,
    whatsapp_opt_in: true,
    source: 'instagram/motoboy-jundiai',
    ...changes,
  };
};

export const PERSONAL = {
  cpf: '529.982.247-25',
  birth_date: '1998-03-14',
  address: { cep: '13201-002', street: 'Rua do Rosário', number: '120', complement: null, district: 'Centro', city_id: JUNDIAI },
};
export const LICENSE = {
  cnh_number: '01234567890',
  cnh_category: 'AB',
  cnh_expires_on: addYears(todaySp(), 4),
  category_a_since: '2018-06-02',
  ear: 'yes',
  course_status: 'approved',
  motorcycle: { ownership: 'own', owner_authorized: null, plate_use: 'commercial', model: 'Honda CG 160', year: 2021, plate: 'BRA-2E19' },
};
export const PAYOUT = {
  pix_key_type: 'cpf',
  pix_key: '529.982.247-25',
  emergency_name: 'Maria Pereira',
  emergency_phone: '(11) 4521-1234',
};
export const AVAILABILITY = { slots: ['sat_dinner', 'fri_dinner'], radius_km: 7 };
export const LAST_WEEK = addDays(todaySp(), -7);

export interface Person {
  id: string;
  cookie: string;
  email: string;
  whatsapp: string;
}

export async function signUp(server: Server, changes: Record<string, unknown> = {}): Promise<Person> {
  const input = signupInput(changes);
  const reply = await server.call('POST', '/v1/auth/signup', { body: input });
  if (reply.status !== 201) throw new Error(`Cadastro falhou: ${reply.text}`);
  return { id: reply.body.user.id, cookie: sessionOf(reply), email: input.email as string, whatsapp: reply.body.user.whatsapp };
}

/** Preenche as etapas de dados. Falha alto se alguma etapa recusar. */
export async function fillSteps(server: Server, { cookie }: Person, changes: Record<string, Record<string, unknown>> = {}): Promise<Reply> {
  const steps: [string, Record<string, unknown>][] = [
    ['functions', { functions: ['courier'] }],
    ['personal', PERSONAL],
    ['license', LICENSE],
    ['availability', AVAILABILITY],
    ['payout', PAYOUT],
  ];
  let reply!: Reply;
  for (const [step, body] of steps) {
    reply = await server.call('PUT', `/v1/registration/${step}`, { cookie, body: { ...body, ...changes[step] } });
    if (reply.status !== 200) throw new Error(`${step}: ${reply.text}`);
  }
  return reply;
}

export const COURIER_DOCUMENTS: [string, Buffer][] = [
  ['face_photo', JPEG],
  ['cnh_digital', PDF],
  ['crlv', PDF],
  ['course_proof', JPEG],
];

export async function submitted(
  server: Server,
  changes: Record<string, unknown> = {},
  steps: Record<string, Record<string, unknown>> = {},
): Promise<Person> {
  const person = await signUp(server, changes);
  await fillSteps(server, person, steps);
  for (const [kind, content] of COURIER_DOCUMENTS) {
    const reply = await server.upload(`/v1/registration/documents/${kind}`, content, { cookie: person.cookie });
    if (reply.status !== 200) throw new Error(`${kind}: ${reply.text}`);
  }
  const reply = await server.call('POST', '/v1/registration/submit', { cookie: person.cookie });
  if (reply.body.status !== 'submitted') throw new Error(`submit: ${reply.text}`);
  return person;
}

export const CONFIRMED = ['requirement.cnh_valid', 'requirement.ear', 'requirement.course'];

/** A equipe confere cada documento e devolve a ficha. */
export async function acceptDocuments(server: Server, staff: string, id: string): Promise<Reply> {
  let file = await server.call('GET', `/v1/staff/registrations/${id}`, { cookie: staff });
  for (const document of file.body.documents) {
    const body = { document_id: document.id, status: 'accepted', reason: null, note: null };
    file = await server.call('PUT', `/v1/staff/registrations/${id}/documents/${document.kind}/review`, { cookie: staff, body });
    if (file.status !== 200) throw new Error(`review: ${file.text}`);
  }
  return file;
}

export const decide = (server: Server, staff: string, id: string, version: number, body: Record<string, unknown>): Promise<Reply> =>
  server.call('POST', `/v1/staff/registrations/${id}/decision`, {
    cookie: staff,
    body: { version, message: null, confirmed_requirements: [], note: null, ...body },
  });

export async function approved(server: Server, staff: string, changes: Record<string, unknown> = {}): Promise<Person> {
  const person = await submitted(server, changes);
  const { body } = await acceptDocuments(server, staff, person.id);
  const reply = await decide(server, staff, person.id, body.version, { decision: 'approve', confirmed_requirements: CONFIRMED });
  if (reply.body.status !== 'approved') throw new Error(`approve: ${reply.text}`);
  return person;
}
