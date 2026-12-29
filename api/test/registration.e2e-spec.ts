import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { addYears, todaySp } from '../src/domain/dates';
import { JPEG, PASSWORD, PDF, PNG, Reply, Server } from './support/server';
import { TEST_STORAGE } from './support/env';
import { AVAILABILITY, CPFS, LICENSE, PAYOUT, PERSONAL, Person, approved, fillSteps, signUp, submitted } from './support/people';

describe('cadastro do profissional', () => {
  let server: Server;
  let person: Person;

  beforeAll(async () => {
    server = await Server.start();
  });
  beforeEach(async () => {
    await server.reset();
    person = await signUp(server);
  });
  afterAll(() => server.stop());

  const put = (step: string, body: unknown, { cookie } = person): Promise<Reply> =>
    server.call('PUT', `/v1/registration/${step}`, { cookie, body });
  const upload = (kind: string, content: Buffer, { cookie } = person) =>
    server.upload(`/v1/registration/documents/${kind}`, content, { cookie });
  const get = ({ cookie } = person) => server.call('GET', '/v1/registration', { cookie });
  const codes = (reply: Reply) => reply.body.pending.map((p: { code: string }) => p.code);
  const files = (id = person.id) => readdirSync(join(TEST_STORAGE, id));

  it('guarda cada etapa sem máscara e diz sempre onde continuar', async () => {
    const steps: [string, unknown, string][] = [
      ['functions', { functions: ['courier'] }, 'personal'],
      ['personal', PERSONAL, 'license'],
      ['license', LICENSE, 'availability'],
      ['availability', AVAILABILITY, 'payout'],
      ['payout', PAYOUT, 'documents'],
    ];
    for (const [step, body, next] of steps) {
      const reply = await put(step, body);
      expect([step, reply.status, reply.body.next_step]).toEqual([step, 200, next]);
    }
    const { body } = await get();
    expect(body.personal).toMatchObject({ cpf: '52998224725', birth_date: '1998-03-14', address: { cep: '13201002', complement: null } });
    expect(body.license.motorcycle).toMatchObject({ plate: 'BRA2E19', owner_authorized: null });
    expect(body.payout).toEqual({
      pix_key_type: 'cpf',
      pix_key: '52998224725',
      emergency_name: 'Maria Pereira',
      emergency_phone: '551145211234',
    });
  });

  it('recusa valor inválido com a mensagem no campo e não guarda nada', async () => {
    const cases: [string, unknown, string][] = [
      ['functions', { functions: [] }, 'functions'],
      ['personal', { ...PERSONAL, cpf: '111.111.111-11' }, 'cpf'],
      ['personal', { ...PERSONAL, birth_date: addYears(todaySp(), -17) }, 'birth_date'],
      ['personal', { ...PERSONAL, birth_date: '1998-02-30' }, 'birth_date'],
      ['personal', { ...PERSONAL, address: { ...PERSONAL.address, city_id: 9 } }, 'address.city_id'],
      ['payout', { ...PAYOUT, pix_key_type: 'email' }, 'pix_key'],
      ['payout', { ...PAYOUT, emergency_phone: person.whatsapp }, 'emergency_phone'],
      ['availability', { slots: ['sat_brunch'], radius_km: 5 }, 'slots.0'],
    ];
    for (const [step, body, field] of cases) {
      const reply = await put(step, body);
      expect([step, reply.status, Object.keys(reply.body.error.fields ?? {})]).toEqual([step, 422, [field]]);
    }
    expect((await get()).body).toMatchObject({ functions: [], personal: null, payout: null, availability: null });
  });

  it('CNH: datas impossíveis, dono da moto e placa são conferidos no campo certo', async () => {
    await put('functions', { functions: ['courier'] });
    await put('personal', PERSONAL);
    const moto = LICENSE.motorcycle;
    const cases: [unknown, string][] = [
      [{ ...LICENSE, category_a_since: null }, 'category_a_since'],
      [{ ...LICENSE, category_a_since: '2010-01-01' }, 'category_a_since'],
      [{ ...LICENSE, category_a_since: addYears(todaySp(), 1) }, 'category_a_since'],
      [{ ...LICENSE, cnh_number: '123' }, 'cnh_number'],
      [{ ...LICENSE, motorcycle: { ...moto, plate: 'AB12' } }, 'motorcycle.plate'],
      [{ ...LICENSE, motorcycle: { ...moto, ownership: 'rented' } }, 'motorcycle.owner_authorized'],
    ];
    for (const [body, field] of cases) {
      const reply = await put('license', body);
      expect([reply.status, Object.keys(reply.body.error.fields)]).toEqual([422, [field]]);
    }
    const noCategoryA = await put('license', { ...LICENSE, cnh_category: 'B' });
    expect(noCategoryA.body.license.category_a_since).toBeNull();
  });

  it('a data da categoria A é conferida de novo quando o nascimento muda', async () => {
    await put('functions', { functions: ['courier'] });
    await put('personal', { ...PERSONAL, birth_date: '1980-05-01' });
    expect((await put('license', { ...LICENSE, category_a_since: '2000-01-01' })).status).toBe(200);
    const younger = { ...PERSONAL, birth_date: '1990-05-01' };
    const refused = await put('personal', younger);
    expect([refused.status, Object.keys(refused.body.error.fields)]).toEqual([422, ['birth_date']]);

    // Quem tira motoboy pode mudar o nascimento. Se marcar de novo, a etapa da CNH volta a ficar aberta.
    await put('functions', { functions: ['helper'] });
    expect((await put('personal', younger)).status).toBe(200);
    const back = await put('functions', { functions: ['courier'] });
    expect(back.body.next_step).toBe('license');
    expect(back.body.pending[0]).toMatchObject({ code: 'step.license', message: expect.stringContaining('18 anos') });
    expect((await put('license', { ...LICENSE, category_a_since: '2010-01-01' })).body.next_step).toBe('availability');
  });

  it('o WhatsApp da conta e o telefone de emergência nunca ficam iguais, por nenhum dos dois lados', async () => {
    const same = await put('payout', { ...PAYOUT, emergency_phone: person.whatsapp });
    expect([same.status, Object.keys(same.body.error.fields)]).toEqual([422, ['emergency_phone']]);
    expect((await put('payout', { ...PAYOUT, emergency_phone: '(11) 97777-1234' })).status).toBe(200);
    const patch = (body: unknown) => server.call('PATCH', '/v1/registration/account', { cookie: person.cookie, body });
    const moved = await patch({ whatsapp: '11 97777-1234', password: PASSWORD });
    expect([moved.status, Object.keys(moved.body.error.fields)]).toEqual([422, ['whatsapp']]);
    expect((await patch({ whatsapp: '11 97777-9999', password: PASSWORD })).status).toBe(200);
  });

  it('quem não é motoboy não passa pela CNH e não vê documento de moto', async () => {
    const reply = await put('functions', { functions: ['helper'] });
    expect(reply.body.steps.map((s: { code: string }) => s.code)).not.toContain('license');
    expect((await put('license', LICENSE)).status).toBe(422);
    expect((await upload('crlv', PDF)).status).toBe(422);
    await put('personal', PERSONAL);
    expect((await put('availability', { slots: ['mon_lunch'], radius_km: 9 })).body.availability.radius_km).toBeNull();
    await put('payout', PAYOUT);
    expect(codes(await get())).toEqual(['document.face_photo']);
  });

  it('o arquivo vale pelo conteúdo, e não pelo nome ou pelo tipo declarado', async () => {
    await put('functions', { functions: ['courier'] });
    const refused: [string, Buffer, number][] = [
      ['face_photo', PDF, 415],
      ['cnh_digital', JPEG, 415],
      ['crlv', Buffer.from('<html><script>alert(1)</script></html>'), 415],
      ['crlv', Buffer.alloc(0), 422],
    ];
    for (const [kind, content, status] of refused) expect([kind, (await upload(kind, content)).status]).toEqual([kind, status]);
    const tooBig = await upload('crlv', Buffer.concat([JPEG, Buffer.alloc(10 * 1024 * 1024)]));
    expect([tooBig.status, tooBig.body.error.code]).toEqual([413, 'FILE_TOO_LARGE']);
    expect((await server.upload('/v1/registration/documents/crlv', JPEG, { cookie: person.cookie, field: 'outro' })).status).toBe(422);
    expect((await upload('passaporte', JPEG)).status).toBe(404);
    expect((await get()).body.documents).toEqual([]);

    await upload('face_photo', PNG);
    const file = await server.call('GET', '/v1/registration/documents/face_photo', { cookie: person.cookie });
    expect(file.bytes.equals(PNG)).toBe(true);
    expect(file.headers).toMatchObject({
      'content-type': 'image/png',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    });
    expect(file.headers['content-disposition']).not.toContain('exe');
  });

  it('trocar o arquivo apaga o antigo, e a CNH completa por um caminho dispensa o outro', async () => {
    await put('functions', { functions: ['courier'] });
    await upload('cnh_front', JPEG);
    await upload('cnh_front', PNG);
    expect(files()).toHaveLength(1);
    await upload('cnh_digital', PDF);
    expect((await get()).body.documents.map((d: { kind: string }) => d.kind)).toEqual(['cnh_digital']);
    expect(files()).toHaveLength(1);
    await upload('cnh_front', JPEG);
    expect(files()).toHaveLength(2);
    await upload('cnh_back', JPEG);
    expect((await get()).body.documents.map((d: { kind: string }) => d.kind)).toEqual(['cnh_front', 'cnh_back']);
    expect(files()).toHaveLength(2);
  });

  it('envio duplo do mesmo documento deixa uma linha e um arquivo', async () => {
    const replies = await Promise.all(Array.from({ length: 4 }, () => upload('face_photo', JPEG)));
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect(await server.db.document.count()).toBe(1);
    expect(files()).toHaveLength(1);
  });

  it('envia sem documento, mas não sem os dados', async () => {
    const early = await server.call('POST', '/v1/registration/submit', { cookie: person.cookie });
    expect([early.status, early.body.error.code]).toEqual([409, 'REGISTRATION_INCOMPLETE']);
    expect(Object.keys(early.body.error.fields)).toContain('step.functions');

    await fillSteps(server, person);
    const sent = await server.call('POST', '/v1/registration/submit', { cookie: person.cookie });
    expect(sent.body).toMatchObject({ status: 'submitted', next_step: null });
    expect(codes(sent)).toEqual(expect.arrayContaining(['document.face_photo', 'document.cnh', 'document.crlv', 'document.course_proof']));
    // O que depende da equipe não aparece para a pessoa.
    expect(sent.body.pending.every((p: { who: string }) => p.who === 'professional')).toBe(true);

    const again = await server.call('POST', '/v1/registration/submit', { cookie: person.cookie });
    expect([again.status, again.body.submitted_at]).toEqual([200, sent.body.submitted_at]);
    expect(await server.db.auditEvent.count({ where: { action: 'registration_submitted' } })).toBe(1);
  });

  it('depois de aprovado: salvar igual não mexe; mudar CNH, nome ou documento devolve para análise', async () => {
    const staff = await server.staff();
    const courier = await approved(server, staff);
    const same: [string, unknown][] = [
      ['license', LICENSE],
      ['personal', PERSONAL],
      ['functions', { functions: ['courier'] }],
      ['availability', { slots: ['mon_lunch'], radius_km: 3 }],
      ['payout', { ...PAYOUT, pix_key: CPFS[1] }],
    ];
    for (const [step, body] of same) expect([step, (await put(step, body, courier)).body.status]).toEqual([step, 'approved']);

    const changed = await put('license', { ...LICENSE, cnh_number: '99999999999' }, courier);
    expect(changed.body.status).toBe('submitted');
    const event = await server.db.auditEvent.findFirstOrThrow({ where: { action: 'registration_returned' } });
    expect(event.data).toEqual({ changed: ['license'] });
    expect(JSON.stringify(event.data)).not.toContain('999');
  });

  it('CEP: achado, não achado, fora do ar e com cidade desconhecida', async () => {
    const cep = (value: string) => server.call('GET', `/v1/cep/${value}`, { cookie: person.cookie });
    expect((await cep('01001-000')).body).toMatchObject({ street: 'Praça da Sé', city: { id: 3550308, name: 'São Paulo', state: 'SP' } });
    expect((await cep('00000000')).body.error.code).toBe('CEP_NOT_FOUND');
    expect([(await cep('99999999')).status, (await cep('99999999')).body.error.code]).toEqual([503, 'CEP_UNAVAILABLE']);
    expect((await cep('123')).status).toBeGreaterThanOrEqual(400);
  });

  it('cidade: acha sem acento, com o estado junto, e prefere o começo do nome', async () => {
    const names = async (q: string) =>
      (await server.call('GET', `/v1/cities?q=${encodeURIComponent(q)}`)).body.cities.map(
        (c: { name: string; state: string }) => `${c.name}/${c.state}`,
      );
    expect((await names('sao paulo'))[0]).toBe('São Paulo/SP');
    expect((await names('jundiai'))[0]).toBe('Jundiaí/SP');
    expect(await names('santa luzia mg')).toEqual(expect.arrayContaining(['Santa Luzia/MG']));
    expect(await names("' OR 1=1 --")).toEqual([]);
  });

  it('duas gravações ao mesmo tempo não se perdem', async () => {
    const [a, b] = await Promise.all([put('functions', { functions: ['courier'] }), put('personal', PERSONAL)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const { body } = await get();
    expect([body.functions, body.personal.cpf]).toEqual([['courier'], '52998224725']);
    const { version } = await server.db.professional.findUniqueOrThrow({ where: { userId: person.id } });
    expect(version).toBe(3);
  });

  it('cadastro recusado não aceita edição, mas a conta continua acessível', async () => {
    const courier = await submitted(server);
    await server.db.professional.update({
      where: { userId: courier.id },
      data: { status: 'rejected', decidedAt: new Date(), decisionMessage: 'Motivo' },
    });
    expect((await put('license', LICENSE, courier)).body.error.code).toBe('REGISTRATION_REJECTED');
    expect((await upload('crlv', PDF, courier)).body.error.code).toBe('REGISTRATION_REJECTED');
    expect((await server.call('PATCH', '/v1/registration/account', { cookie: courier.cookie, body: { city_id: 3550308 } })).status).toBe(
      200,
    );
  });
});
