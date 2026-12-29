import { addDays, addYears, todaySp } from '../src/domain/dates';
import { uuidv7 } from '../src/domain/uuid';
import { PDF, Reply, Server, STAFF_EMAIL } from './support/server';
import {
  CONFIRMED,
  CPFS,
  JUNDIAI,
  LICENSE,
  PERSONAL,
  Person,
  acceptDocuments,
  decide,
  fillSteps,
  signUp,
  submitted,
} from './support/people';

describe('conferência pela equipe', () => {
  let server: Server;
  let staff: string;

  beforeAll(async () => {
    server = await Server.start();
  });
  beforeEach(async () => {
    await server.reset();
    staff = await server.staff();
  });
  afterAll(() => server.stop());

  const file = (id: string) => server.call('GET', `/v1/staff/registrations/${id}`, { cookie: staff });
  const list = (query = '') => server.call('GET', `/v1/staff/registrations${query}`, { cookie: staff });
  const review = (id: string, kind: string, body: Record<string, unknown>) =>
    server.call('PUT', `/v1/staff/registrations/${id}/documents/${kind}/review`, {
      cookie: staff,
      body: { reason: null, note: null, ...body },
    });
  const documentId = (reply: Reply, kind: string) => reply.body.documents.find((d: { kind: string }) => d.kind === kind).id;
  const mine = ({ cookie }: Person) => server.call('GET', '/v1/registration', { cookie });

  it('caminho completo: confere, aprova, e a pessoa vê aprovado', async () => {
    const person = await submitted(server);
    const opened = await file(person.id);
    expect(opened.body).toMatchObject({ status: 'submitted', queue: { position: 1, total: 1 }, source: 'instagram/motoboy-jundiai' });
    expect(opened.body.pending.map((p: { state: string }) => p.state).sort()).toEqual([
      'to_confirm',
      'to_confirm',
      'to_confirm',
      'waiting',
      'waiting',
      'waiting',
      'waiting',
    ]);

    const accepted = await acceptDocuments(server, staff, person.id);
    const done = await decide(server, staff, person.id, accepted.body.version, { decision: 'approve', confirmed_requirements: CONFIRMED });
    expect([done.status, done.body.status, done.body.queue]).toEqual([200, 'approved', null]);
    expect(done.body.events.map((e: { action: string }) => e.action)).toEqual([
      'registration_approved',
      ...Array(4).fill('document_reviewed'),
      'registration_submitted',
    ]);
    expect(done.body.events[0]).toMatchObject({ actor_name: 'Equipe Teste', data: { confirmed_requirements: CONFIRMED } });
    expect((await mine(person)).body).toMatchObject({ status: 'approved', next_step: null });
  });

  it('não aprova com pendência, e diz cada uma pelo código', async () => {
    const person = await signUp(server);
    await fillSteps(server, person, { license: { ear: 'unknown', course_status: 'not_done' } });
    await server.call('POST', '/v1/registration/submit', { cookie: person.cookie });
    const { version } = (await file(person.id)).body;
    const blocked = await decide(server, staff, person.id, version, { decision: 'approve' });
    expect([blocked.status, blocked.body.error.code]).toEqual([409, 'APPROVAL_BLOCKED']);
    expect(Object.keys(blocked.body.error.fields).sort()).toEqual([
      'document.cnh',
      'document.crlv',
      'document.face_photo',
      'requirement.cnh_valid',
      'requirement.course',
      'requirement.ear',
    ]);
    const confirmed = await decide(server, staff, person.id, version, { decision: 'approve', confirmed_requirements: CONFIRMED });
    // Curso não feito não se confirma: não existe comprovante para olhar.
    expect(Object.keys(confirmed.body.error.fields)).toContain('requirement.course');
    expect(Object.keys(confirmed.body.error.fields)).not.toContain('requirement.ear');
    expect((await mine(person)).body.status).toBe('submitted');
  });

  it('idade e tempo de categoria A bloqueiam mesmo com tudo confirmado', async () => {
    const birth = addDays(addYears(todaySp(), -20), 0);
    const person = await submitted(
      server,
      {},
      {
        personal: { ...PERSONAL, birth_date: birth },
        license: { category_a_since: addYears(todaySp(), -1) },
      },
    );
    const { body } = await acceptDocuments(server, staff, person.id);
    const reply = await decide(server, staff, person.id, body.version, { decision: 'approve', confirmed_requirements: CONFIRMED });
    expect(Object.keys(reply.body.error.fields).sort()).toEqual(['requirement.category_a_two_years', 'requirement.min_age']);
  });

  it('CNH com data vencida só aprova com a anotação de onde a equipe viu que vale', async () => {
    const person = await submitted(server, {}, { license: { cnh_expires_on: addDays(todaySp(), -10) } });
    const { body } = await acceptDocuments(server, staff, person.id);
    const approve = (note: string | null) =>
      decide(server, staff, person.id, body.version, { decision: 'approve', confirmed_requirements: CONFIRMED, note });
    const without = await approve(null);
    expect([without.status, Object.keys(without.body.error.fields)]).toEqual([422, ['note']]);
    expect((await approve('Renovada, vista no aplicativo')).body.status).toBe('approved');
  });

  it('decidir com a ficha desatualizada falha, e duas decisões juntas valem uma', async () => {
    const person = await submitted(server);
    const { body } = await acceptDocuments(server, staff, person.id);
    await server.call('PUT', '/v1/registration/license', { cookie: person.cookie, body: { ...LICENSE, cnh_number: '11111111111' } });
    const approve = { decision: 'approve', confirmed_requirements: CONFIRMED };
    const stale = await decide(server, staff, person.id, body.version, approve);
    expect([stale.status, stale.body.error.code]).toEqual([409, 'REGISTRATION_CHANGED']);

    const { version } = (await file(person.id)).body;
    const both = await Promise.all([
      decide(server, staff, person.id, version, approve),
      decide(server, staff, person.id, version, { decision: 'reject', message: 'Documento de outra pessoa' }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('documento trocado no meio da conferência não recebe a decisão do antigo', async () => {
    const person = await submitted(server);
    const old = documentId(await file(person.id), 'crlv');
    await server.upload('/v1/registration/documents/crlv', PDF, { cookie: person.cookie });
    const reply = await review(person.id, 'crlv', { document_id: old, status: 'accepted' });
    expect([reply.status, reply.body.error.code]).toEqual([409, 'DOCUMENT_CHANGED']);
  });

  it('pedir correção: a pessoa vê o motivo, manda outro arquivo e reenvia', async () => {
    const person = await submitted(server);
    const id = documentId(await file(person.id), 'crlv');
    const noReason = await review(person.id, 'crlv', { document_id: id, status: 'rejected' });
    expect(Object.keys(noReason.body.error.fields)).toEqual(['reason']);
    const rejected = await review(person.id, 'crlv', {
      document_id: id,
      status: 'rejected',
      reason: 'other',
      note: 'Este é o CRLV de 2023',
    });
    const asked = await decide(server, staff, person.id, rejected.body.version, { decision: 'request_changes' });
    expect(asked.body.status).toBe('changes_requested');

    const seen = (await mine(person)).body;
    expect(seen).toMatchObject({ status: 'changes_requested', next_step: 'documents' });
    expect(seen.pending[0]).toMatchObject({ code: 'document.crlv', state: 'rejected' });
    expect(seen.pending[0].message).toContain('Este é o CRLV de 2023');

    const fixed = await server.upload('/v1/registration/documents/crlv', PDF, { cookie: person.cookie });
    expect(fixed.body).toMatchObject({ status: 'changes_requested', next_step: 'review' });
    const again = await server.call('POST', '/v1/registration/submit', { cookie: person.cookie });
    expect(again.body.status).toBe('submitted');
  });

  it('pedir correção sem dizer o quê, ou recusar sem motivo, não passa', async () => {
    const person = await submitted(server);
    const { version } = (await file(person.id)).body;
    for (const decision of ['request_changes', 'reject']) {
      const reply = await decide(server, staff, person.id, version, { decision });
      expect([decision, reply.status, Object.keys(reply.body.error.fields)]).toEqual([decision, 422, ['message']]);
    }
    const rejected = await decide(server, staff, person.id, version, { decision: 'reject', message: 'Idade não confere com a CNH' });
    expect(rejected.body.status).toBe('rejected');
    expect((await mine(person)).body.decision_message).toBe('Idade não confere com a CNH');
    // Recusado pode voltar atrás: a equipe reabre pedindo correção.
    const reopened = await decide(server, staff, person.id, rejected.body.version, {
      decision: 'request_changes',
      message: 'Mande a CNH nova',
    });
    expect(reopened.body.status).toBe('changes_requested');
  });

  it('documento recusado que a pessoa não vê mais não dispensa a mensagem', async () => {
    const person = await submitted(server);
    const sent = await server.upload('/v1/registration/documents/course_proof', PDF, { cookie: person.cookie });
    expect(sent.status).toBe(200);
    const id = documentId(await file(person.id), 'course_proof');
    await review(person.id, 'course_proof', { document_id: id, status: 'rejected', reason: 'other', note: 'Ilegível' });
    await server.call('PUT', '/v1/registration/license', { cookie: person.cookie, body: { ...LICENSE, course_status: 'not_done' } });

    const { version } = (await file(person.id)).body;
    const silent = await decide(server, staff, person.id, version, { decision: 'request_changes' });
    expect([silent.status, Object.keys(silent.body.error.fields)]).toEqual([422, ['message']]);
  });

  it('histórico longo: vêm as 100 linhas mais novas e o total de verdade', async () => {
    const person = await submitted(server);
    const before = (await file(person.id)).body;
    expect(before.events_total).toBe(before.events.length);
    const data = Array.from({ length: 120 }, () => ({ action: 'document_viewed' as const, subjectId: person.id, data: { kind: 'crlv' } }));
    await server.db.auditEvent.createMany({ data });
    const { events, events_total: total } = (await file(person.id)).body;
    expect([events.length, total]).toEqual([100, before.events_total + 120]);
  });

  it('abrir um documento fica registrado, e o arquivo é o que a pessoa mandou', async () => {
    const person = await submitted(server);
    const reply = await server.call('GET', `/v1/staff/registrations/${person.id}/documents/crlv`, { cookie: staff });
    expect(reply.bytes.equals(PDF)).toBe(true);
    const event = await server.db.auditEvent.findFirstOrThrow({ where: { action: 'document_viewed' }, include: { actor: true } });
    expect([event.actor?.email, event.subjectId, event.data]).toEqual([STAFF_EMAIL, person.id, { kind: 'crlv' }]);
  });

  it('lista: filtros, busca por nome sem acento, CPF com pontos e telefone, e páginas', async () => {
    const joao = await submitted(server);
    const ana = await signUp(server, { name: 'Ana Conceição Souza', whatsapp: '11 95555-1234', city_id: 3550308 });
    await signUp(server, { name: 'Bruno Lima' });
    const names = async (query: string) => (await list(query)).body.items.map((i: { name: string }) => i.name);
    expect(await names('?q=conceicao')).toEqual(['Ana Conceição Souza']);
    expect(await names('?q=529.982.247-25')).toEqual(['João Pereira da Silva']);
    expect(await names(`?q=${encodeURIComponent('(11) 95555-1234')}`)).toEqual(['Ana Conceição Souza']);
    expect(await names('?q=--')).toEqual([]);
    expect(await names('?q=()')).toEqual([]);
    expect(await names('?status=submitted')).toEqual(['João Pereira da Silva']);
    expect(await names('?city_id=3550308')).toEqual(['Ana Conceição Souza']);
    expect(await names('?next_step=functions')).toEqual(['Bruno Lima', 'Ana Conceição Souza']);
    expect(await names('?function=courier&sort=oldest_submitted')).toEqual(['João Pereira da Silva']);
    const page = (await list('?page=2&page_size=2')).body;
    expect([page.total, page.items.length, page.items[0].id]).toEqual([3, 1, joao.id]);
    expect((await list('?status=qualquer')).status).toBe(422);
    expect(JSON.stringify((await list()).body)).not.toContain(CPFS[0]);
    expect(ana.id).toBeDefined();
  });

  it('resumo: os números batem com as linhas do banco', async () => {
    await submitted(server);
    await signUp(server);
    const { body } = await server.call('GET', '/v1/staff/summary', { cookie: staff });
    expect(body.registrations.total).toBe(2);
    expect(body.registrations.by_status).toMatchObject({ draft: 1, submitted: 1, approved: 0 });
    expect(body.registrations.draft_by_step.functions).toBe(1);
    expect(body.registrations.created_by_day).toHaveLength(30);
    expect(body.registrations.created_by_day.at(-1)).toEqual({ day: todaySp(), count: 2 });
  });

  it('planilha: sem CPF, Pix, endereço nem emergência, sem fórmula, e a busca não fica no histórico', async () => {
    await submitted(server, { name: 'Zé =CMD() Silva', source: '=HYPERLINK("http://golpe")' });
    const reply = await server.call('GET', '/v1/staff/registrations/export?q=529.982.247-25', { cookie: staff });
    expect(reply.headers['content-type']).toContain('text/csv');
    expect(reply.headers['content-disposition']).toBe(`attachment; filename="profissionais-${todaySp()}.csv"`);
    expect(reply.text.charCodeAt(0)).toBe(0xfeff);
    expect(reply.text.trim().split('\r\n')).toHaveLength(2);
    expect(reply.text).not.toMatch(/52998224725|Rua do Rosário|Maria Pereira|(^|;)"?=/m);
    const event = await server.db.auditEvent.findFirstOrThrow({ where: { action: 'registrations_exported' } });
    expect(event.data).toEqual({ filters: {}, searched: true, rows: 1 });
  });

  it('planilha maior que um lote sai inteira, na ordem e sem repetir', async () => {
    const people = Array.from({ length: 620 }, (_, i) => ({
      id: uuidv7(),
      name: `Pessoa ${String(i).padStart(3, '0')}`,
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
    }));
    await server.db.user.createMany({
      data: people.map(({ id, name }, i) => ({
        id,
        name,
        searchName: name.toLowerCase(),
        email: `lote${i}@teste.local`,
        whatsapp: `55119${String(10_000_000 + i)}`,
        passwordHash: 'x',
      })),
    });
    await server.db.professional.createMany({
      data: people.map(({ id, createdAt }) => ({ userId: id, cityId: JUNDIAI, whatsappOptIn: false, createdAt })),
    });
    const { text } = await server.call('GET', '/v1/staff/registrations/export', { cookie: staff });
    const names = text
      .trim()
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(';')[0]!.replaceAll('"', ''));
    expect(names).toEqual(people.map((p) => p.name).reverse());
  });

  it('link de senha gerado pela equipe funciona e não aparece no histórico', async () => {
    const person = await signUp(server);
    const link = await server.call('POST', `/v1/staff/registrations/${person.id}/password-link`, { cookie: staff });
    expect(link.status).toBe(201);
    const token = link.body.url.split('#token=')[1];
    expect((await server.call('POST', '/v1/auth/reset-password', { body: { token, password: 'moto-azul-22' } })).status).toBe(200);
    expect(JSON.stringify(await server.db.auditEvent.findMany())).not.toContain(token);
  });
});
