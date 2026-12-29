import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { PASSWORD, Reply, Server, sessionOf } from './support/server';
import { TEST_STORAGE } from './support/env';
import { CPFS, JUNDIAI, PERSONAL, approved, signUp, signupInput, submitted } from './support/people';

describe('conta e senha', () => {
  let server: Server;

  beforeAll(async () => {
    server = await Server.start();
  });
  afterEach(() => server.reset());
  afterAll(() => server.stop());

  const login = (identifier: string, password = PASSWORD) => server.call('POST', '/v1/auth/login', { body: { identifier, password } });
  const me = (cookie: string) => server.call('GET', '/v1/auth/me', { cookie });

  it('cria a conta, entra e guarda os três aceites com a versão', async () => {
    const reply = await server.call('POST', '/v1/auth/signup', {
      body: signupInput({ email: ' Joao@Teste.LOCAL ', whatsapp: '+55 11 98765-4321' }),
    });
    expect(reply.status).toBe(201);
    expect(reply.body.user).toMatchObject({ email: 'joao@teste.local', whatsapp: '5511987654321', is_staff: false });
    expect(reply.body.user.registration).toEqual({ status: 'draft', next_step: 'functions' });
    const [cookie] = [reply.headers['set-cookie']].flat();
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect((await me(sessionOf(reply))).body).toEqual(reply.body);

    const consents = await server.db.consent.findMany({ orderBy: { kind: 'asc' } });
    expect(consents.map((c) => [c.kind, c.version, c.granted])).toEqual([
      ['terms', '2026-12-29.3', true],
      ['privacy', '2026-12-29.3', true],
      ['whatsapp', '2026-12-29', true],
    ]);
    const row = await server.db.user.findFirstOrThrow();
    expect(row.passwordHash).not.toContain(PASSWORD);
  });

  it('dez cadastros ao mesmo tempo com o mesmo WhatsApp criam uma conta só', async () => {
    const shared = signupInput();
    const replies = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        server.call('POST', '/v1/auth/signup', { body: { ...shared, email: `corrida${i}@teste.local` } }),
      ),
    );
    expect(replies.filter((r) => r.status === 201)).toHaveLength(1);
    const refused = replies.filter((r) => r.status === 409);
    expect(refused).toHaveLength(9);
    expect(refused.every((r) => r.body.error.code === 'ACCOUNT_EXISTS' && r.body.error.fields.whatsapp)).toBe(true);
    expect(await server.db.user.count()).toBe(1);
    expect(await server.db.professional.count()).toBe(1);
  });

  it('repetir o mesmo pedido com a senha certa entra; com a senha errada, avisa que já existe', async () => {
    const input = signupInput();
    await server.call('POST', '/v1/auth/signup', { body: input });
    const again = await server.call('POST', '/v1/auth/signup', { body: input });
    expect(again.status).toBe(200);
    expect((await me(sessionOf(again))).status).toBe(200);
    const other = await server.call('POST', '/v1/auth/signup', { body: { ...input, password: 'outra-senha-1' } });
    expect([other.status, other.body.error.code]).toEqual([409, 'ACCOUNT_EXISTS']);
    expect(Object.keys(other.body.error.fields).sort()).toEqual(['email', 'whatsapp']);
    expect(await server.db.user.count()).toBe(1);
  });

  it('pedido repetido entra na conta mesmo com a busca de CEP fora do ar', async () => {
    const input = signupInput({ cep: '99999-999' });
    expect((await server.call('POST', '/v1/auth/signup', { body: { ...input, city_id: JUNDIAI } })).status).toBe(201);
    expect((await server.call('POST', '/v1/auth/signup', { body: input })).status).toBe(200);
    const wrong = await server.call('POST', '/v1/auth/signup', { body: { ...input, password: 'outra-senha-1' } });
    expect([wrong.status, wrong.body.error.code]).toEqual([409, 'ACCOUNT_EXISTS']);
  });

  it('recusa cada campo inválido no campo certo, e versão velha dos termos com 409', async () => {
    const bad = await server.call('POST', '/v1/auth/signup', {
      body: { ...signupInput(), name: 'João', whatsapp: '1133334444', email: 'x', password: '123', extra: 1 },
    });
    expect([bad.status, bad.body.error.code]).toEqual([422, 'VALIDATION_ERROR']);
    expect(Object.keys(bad.body.error.fields)).toEqual(expect.arrayContaining(['name', 'whatsapp', 'email', 'password']));
    const old = await server.call('POST', '/v1/auth/signup', { body: signupInput({ accepted_terms_version: '2020-01-01' }) });
    expect([old.status, old.body.error.code]).toEqual([409, 'LEGAL_VERSION_OUTDATED']);
    for (const [changes, field] of [
      [{ city_id: 1 }, 'city_id'],
      [{ cpf: '111.111.111-11' }, 'cpf'],
      [{ cep: '1320' }, 'cep'],
      [{ cep: undefined }, 'cep'],
      [{ cep: undefined, city_id: JUNDIAI }, 'cep'],
    ] as const) {
      const one = await server.call('POST', '/v1/auth/signup', { body: signupInput(changes) });
      expect([one.status, Object.keys(one.body.error.fields)]).toEqual([422, [field]]);
    }
    expect(await server.db.user.count()).toBe(0);
  });

  it('a cidade vem do CEP; se a busca não responde ou não conhece a cidade, a pessoa escolhe e a conta sai', async () => {
    const signup = (changes: Record<string, unknown>) => server.call('POST', '/v1/auth/signup', { body: signupInput(changes) });
    const wrong = await signup({ cep: '00000-000' });
    expect([wrong.status, wrong.body.error.fields]).toEqual([422, { cep: 'Não achamos este CEP. Confira os números.' }]);
    for (const cep of ['99999-999', '11111-111']) {
      const asks = await signup({ cep });
      expect([asks.status, Object.keys(asks.body.error.fields)]).toEqual([422, ['city_id']]);
      expect((await signup({ cep, city_id: JUNDIAI })).status).toBe(201);
    }
    const found = await signUp(server, { cep: '01001000' });
    const { body } = await server.call('GET', '/v1/registration', { cookie: found.cookie });
    expect(body.account).toMatchObject({ cep: '01001000', city: { name: 'São Paulo' } });
  });

  it('a página que ficou aberta de antes, sem CEP nem endereço, manda atualizar', async () => {
    const signup = signupInput({
      cep: undefined,
      city_id: JUNDIAI,
      accepted_terms_version: '2026-12-29.2',
      accepted_privacy_version: '2026-12-29.2',
    });
    const old = await server.call('POST', '/v1/auth/signup', { body: signup });
    expect([old.status, old.body.error.message]).toEqual([409, 'Os termos mudaram. Atualize a página e confira de novo.']);
    const { cookie } = await signUp(server);
    const { address: _, ...data } = PERSONAL;
    const step = await server.call('PUT', '/v1/registration/personal', { cookie, body: data });
    expect([step.status, step.body.error.fields]).toEqual([422, { address: 'Atualize a página para preencher o endereço.' }]);
  });

  it('quem criou a conta quando o CEP não era pedido entra e completa o endereço em "Seus dados"', async () => {
    const { cookie, id } = await signUp(server);
    await server.db.professional.update({ where: { userId: id }, data: { cep: null } });
    const before = await server.call('GET', '/v1/registration', { cookie });
    expect([before.status, before.body.account.cep, before.body.personal]).toEqual([200, null, null]);
    const saved = await server.call('PUT', '/v1/registration/personal', { cookie, body: PERSONAL });
    expect([saved.status, saved.body.account.cep, saved.body.personal.address.number]).toEqual([200, '13201002', '120']);
  });

  it('com a conta rápida a pessoa já entra: CPF e CEP guardados, "Seus dados" ainda por fazer', async () => {
    const { cookie } = await signUp(server, { cpf: '390.533.447-05' });
    const { status, body } = await server.call('GET', '/v1/registration', { cookie });
    expect([status, body.status, body.next_step, body.personal]).toEqual([200, 'draft', 'functions', null]);
    expect(body.account).toMatchObject({ cpf: '39053344705', cep: '13201002', city: { id: JUNDIAI } });
    expect(body.steps.find((s: { code: string }) => s.code === 'personal').done).toBe(false);
    const sent = await server.call('POST', '/v1/registration/submit', { cookie });
    expect([sent.status, sent.body.error.code]).toEqual([409, 'REGISTRATION_INCOMPLETE']);
  });

  it('dez contas ao mesmo tempo com o mesmo CPF criam uma só, e o erro não conta de quem é', async () => {
    const replies = await Promise.all(
      Array.from({ length: 10 }, () => server.call('POST', '/v1/auth/signup', { body: signupInput({ cpf: CPFS[2] }) })),
    );
    expect(replies.filter((r) => r.status === 201)).toHaveLength(1);
    const refused = replies.filter((r) => r.status === 409);
    expect(refused).toHaveLength(9);
    for (const { body } of refused) {
      expect([body.error.code, Object.keys(body.error.fields)]).toEqual(['CPF_TAKEN', ['cpf']]);
    }
    expect([await server.db.user.count(), await server.db.professional.count()]).toEqual([1, 1]);
  });

  it('entra com WhatsApp em qualquer formato ou com e-mail, e sai de verdade', async () => {
    const person = await signUp(server, { whatsapp: '11 97777-1234' });
    for (const id of [person.email.toUpperCase(), '11977771234', '(11) 97777-1234', '+5511977771234']) {
      expect([id, (await login(id)).status]).toEqual([id, 200]);
    }
    const out = await server.call('POST', '/v1/auth/logout', { cookie: person.cookie });
    expect(out.status).toBe(204);
    expect((await me(person.cookie)).status).toBe(401);
  });

  it('conta que não existe e senha errada respondem igual', async () => {
    const person = await signUp(server);
    const wrong = await login(person.email, 'senha-errada-1');
    const nobody = await login('ninguem@teste.local', 'senha-errada-1');
    expect(wrong.status).toBe(401);
    expect(nobody.body).toEqual(wrong.body);
  });

  it('trava no quinto erro, mesmo com tentativas juntas, e a senha certa não passa', async () => {
    const person = await signUp(server);
    const replies = await Promise.all(Array.from({ length: 12 }, () => login(person.email, 'senha-errada-1')));
    expect(replies.filter((r) => r.status === 401)).toHaveLength(4);
    expect(replies.filter((r) => r.status === 429 && r.body.error.code === 'ACCOUNT_LOCKED')).toHaveLength(8);
    expect((await login(person.email)).status).toBe(429);
    expect((await me(person.cookie)).status).toBe(200);
  });

  it('senha nova pelo link destrava, encerra as outras sessões e o link vale uma vez', async () => {
    const person = await signUp(server);
    for (let i = 0; i < 5; i += 1) await login(person.email, 'senha-errada-1');
    const forgot = await server.call('POST', '/v1/auth/forgot-password', { body: { identifier: person.email } });
    expect(forgot.body).toEqual({ channel: 'email' });
    await waitFor(() => server.mails.length === 1);
    const token = server.mails[0]!.link.split('#token=')[1]!;

    const reset = await server.call('POST', '/v1/auth/reset-password', { body: { token, password: 'moto-azul-22' } });
    expect(reset.status).toBe(200);
    expect((await me(person.cookie)).status).toBe(401);
    expect((await me(sessionOf(reset))).status).toBe(200);
    expect((await login(person.email, 'moto-azul-22')).status).toBe(200);
    expect((await login(person.email)).status).toBe(401);
    const again = await server.call('POST', '/v1/auth/reset-password', { body: { token, password: 'moto-verde-33' } });
    expect([again.status, again.body.error.code]).toEqual([410, 'RESET_LINK_INVALID']);
  });

  it('link vencido não vale', async () => {
    const person = await signUp(server);
    await server.call('POST', '/v1/auth/forgot-password', { body: { identifier: person.email } });
    await waitFor(() => server.mails.length === 1);
    await server.db.user.updateMany({ data: { resetTokenExpiresAt: new Date(Date.now() - 1000) } });
    const token = server.mails[0]!.link.split('#token=')[1]!;
    expect((await server.call('POST', '/v1/auth/reset-password', { body: { token, password: 'moto-azul-22' } })).status).toBe(410);
  });

  it('trocar o WhatsApp ou o e-mail inutiliza o link que foi para o contato antigo; trocar a cidade não', async () => {
    const staff = await server.staff();
    const person = await signUp(server);
    const patch = (body: unknown) => server.call('PATCH', '/v1/registration/account', { cookie: person.cookie, body });
    const newLink = async () => {
      const link = await server.call('POST', `/v1/staff/registrations/${person.id}/password-link`, { cookie: staff });
      return link.body.url.split('#token=')[1] as string;
    };
    const use = (token: string) => server.call('POST', '/v1/auth/reset-password', { body: { token, password: 'moto-azul-22' } });

    for (const change of [{ whatsapp: '11 96666-0000' }, { email: 'novo@teste.local' }]) {
      const token = await newLink();
      expect((await patch({ ...change, password: PASSWORD })).status).toBe(200);
      expect([change, (await use(token)).status]).toEqual([change, 410]);
    }
    const token = await newLink();
    expect((await patch({ city_id: 3550308, whatsapp: '11 96666-0000' })).status).toBe(200);
    expect((await use(token)).status).toBe(200);
  });

  it('esqueci a senha responde igual para quem não existe, e aponta o suporte quando não há e-mail', async () => {
    const person = await signUp(server);
    const known = await server.call('POST', '/v1/auth/forgot-password', { body: { identifier: person.email } });
    const unknown = await server.call('POST', '/v1/auth/forgot-password', { body: { identifier: 'ninguem@teste.local' } });
    expect(unknown.body).toEqual(known.body);
    server.mailerWorks = false;
    const support = await server.call('POST', '/v1/auth/forgot-password', { body: { identifier: person.email } });
    server.mailerWorks = true;
    expect(support.body).toEqual({ channel: 'support' });
  });

  it('mudar WhatsApp ou e-mail pede a senha; mudar cidade não', async () => {
    const person = await signUp(server);
    const patch = (body: unknown): Promise<Reply> => server.call('PATCH', '/v1/registration/account', { cookie: person.cookie, body });
    expect((await patch({ city_id: 3550308 })).body.account.city.name).toBe('São Paulo');
    const without = await patch({ whatsapp: '11 96666-0000' });
    expect([without.status, Object.keys(without.body.error.fields)]).toEqual([422, ['password']]);
    const wrong = await patch({ whatsapp: '11 96666-0000', password: 'errada-123' });
    expect([wrong.status, wrong.body.error.code]).toEqual([422, 'WRONG_PASSWORD']);
    expect((await patch({ whatsapp: '11 96666-0000', password: PASSWORD })).body.account.whatsapp).toBe('5511966660000');
    const other = await signUp(server);
    const taken = await patch({ whatsapp: other.whatsapp, password: PASSWORD });
    expect([taken.status, Object.keys(taken.body.error.fields)]).toEqual([409, ['whatsapp']]);
  });

  it('desligar os avisos do WhatsApp guarda um aceite novo; repetir não', async () => {
    const person = await signUp(server);
    for (let i = 0; i < 2; i += 1) {
      await server.call('PATCH', '/v1/registration/account', { cookie: person.cookie, body: { whatsapp_opt_in: false } });
    }
    const consents = await server.db.consent.findMany({ where: { kind: 'whatsapp' }, orderBy: { createdAt: 'asc' } });
    expect(consents.map((c) => c.granted)).toEqual([true, false]);
  });

  it('excluir apaga linhas e arquivos, encerra a sessão e deixa o histórico sem dado pessoal', async () => {
    const staff = await server.staff();
    const person = await approved(server, staff);
    expect(readdirSync(join(TEST_STORAGE, person.id))).toHaveLength(4);

    const wrong = await server.call('POST', '/v1/account/delete', { cookie: person.cookie, body: { password: 'errada-123' } });
    expect(wrong.status).toBe(422);
    const done = await server.call('POST', '/v1/account/delete', { cookie: person.cookie, body: { password: PASSWORD } });
    expect(done.status).toBe(204);

    expect((await me(person.cookie)).status).toBe(401);
    expect(await server.db.user.count({ where: { isStaff: false } })).toBe(0);
    for (const table of ['professional', 'courierProfile', 'document', 'consent'] as const) {
      expect([table, await (server.db[table] as { count(): Promise<number> }).count()]).toEqual([table, 0]);
    }
    const dir = join(TEST_STORAGE, person.id);
    expect(existsSync(dir) ? readdirSync(dir) : []).toEqual([]);
    const events = await server.db.auditEvent.findMany();
    expect(events.map((e) => e.action)).toContain('account_deleted');
    expect(events.every((e) => JSON.stringify(e.data) === '{}')).toBe(true);
  });

  it('o mesmo CPF não entra em duas contas, nem com pedidos juntos', async () => {
    await submitted(server);
    const others = await Promise.all([signUp(server), signUp(server)]);
    const taken = await server.call('PUT', '/v1/registration/personal', { cookie: others[0]!.cookie, body: PERSONAL });
    expect([taken.status, taken.body.error.code]).toEqual([409, 'CPF_TAKEN']);
    const race = await Promise.all(
      others.map(({ cookie }) => server.call('PUT', '/v1/registration/personal', { cookie, body: { ...PERSONAL, cpf: CPFS[1] } })),
    );
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

async function waitFor(ready: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !ready(); i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
  if (!ready()) throw new Error('Não aconteceu em 2 segundos.');
}
