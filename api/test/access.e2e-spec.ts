import { PASSWORD, Server } from './support/server';
import { Person, approved, signUp, submitted } from './support/people';

/** As únicas rotas que respondem sem login. Rota nova que não estiver aqui precisa exigir sessão. */
const PUBLIC_ROUTES = [
  'GET /health',
  'GET /v1/cities',
  'GET /v1/pricing',
  'POST /v1/auth/forgot-password',
  'POST /v1/auth/login',
  'POST /v1/auth/logout',
  'POST /v1/auth/reset-password',
  'POST /v1/auth/signup',
  'POST /v1/restaurant-interests',
];
const ANY_LOGIN = ['GET /v1/auth/me', 'GET /v1/cep/:cep'];

const sample = (url: string) =>
  url.replace(':id', '01a2bcbe-8038-7f6a-9f13-d6aba554e345').replace(':kind', 'crlv').replace(':cep', '01001000');

describe('quem pode o quê', () => {
  let server: Server;
  let staff: string;
  let person: Person;
  let routes: { name: string; method: string; url: string }[];

  beforeAll(async () => {
    server = await Server.start();
    staff = await server.staff();
    person = await signUp(server);
    routes = server.routes.map(({ method, url }) => ({ name: `${method} ${url}`, method, url }));
  });
  afterAll(() => server.stop());

  it('sem login, só respondem as rotas públicas do contrato', async () => {
    expect(routes.length).toBeGreaterThan(30);
    const open: string[] = [];
    for (const { name, method, url } of routes) if ((await server.call(method, sample(url))).status !== 401) open.push(name);
    expect(open.sort()).toEqual(PUBLIC_ROUTES);
  });

  it('profissional recebe 403 em toda rota da equipe', async () => {
    const staffRoutes = routes.filter(({ url }) => url.startsWith('/v1/staff'));
    expect(staffRoutes.length).toBeGreaterThanOrEqual(13);
    for (const { name, method, url } of staffRoutes) {
      const reply = await server.call(method, sample(url), { cookie: person.cookie });
      expect([name, reply.status, reply.body.error.code]).toEqual([name, 403, 'FORBIDDEN']);
    }
  });

  it('conta da equipe recebe 403 em toda rota do profissional', async () => {
    const own = routes.filter(
      ({ name, url }) => !url.startsWith('/v1/staff') && !PUBLIC_ROUTES.includes(name) && !ANY_LOGIN.includes(name),
    );
    expect(own.map((r) => r.url)).toContain('/v1/registration/submit');
    for (const { name, method, url } of own) {
      expect([name, (await server.call(method, sample(url), { cookie: staff })).status]).toEqual([name, 403]);
    }
  });

  it('escrita com o cookie vinda de outro site é barrada, com ou sem Origin', async () => {
    for (const origin of ['https://golpe.exemplo', null]) {
      const reply = await server.call('PUT', '/v1/registration/functions', {
        cookie: person.cookie,
        origin,
        body: { functions: ['helper'] },
      });
      expect([reply.status, reply.body.error.code]).toEqual([403, 'ORIGIN_NOT_ALLOWED']);
    }
    expect((await server.call('GET', '/v1/registration', { cookie: person.cookie, origin: null })).body.functions).toEqual([]);
  });

  it('outro site não consegue fazer a pessoa entrar na conta de quem ataca, nem sair da dela', async () => {
    const login = { identifier: person.email, password: PASSWORD };
    const other = { origin: 'https://golpe.exemplo' };
    for (const [url, body] of [
      ['login', login],
      ['reset-password', { token: 'x'.repeat(43), password: PASSWORD }],
      ['logout', undefined],
    ] as const) {
      const reply = await server.call('POST', `/v1/auth/${url}`, { ...other, body });
      expect([url, reply.status, reply.headers['set-cookie']]).toEqual([url, 403, undefined]);
    }
    // Formulário comum é o que outro site consegue mandar sem pedir licença. Não aceitamos nem sem Origin.
    const form = await server.call('POST', '/v1/auth/login', {
      origin: null,
      body: new URLSearchParams(login).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect([form.status, form.headers['set-cookie']]).toEqual([415, undefined]);
  });

  it('o mesmo token no cabeçalho Authorization funciona sem Origin', async () => {
    const authorization = `Bearer ${person.cookie.split('=')[1]}`;
    expect((await server.call('GET', '/v1/registration', { origin: null, headers: { authorization } })).status).toBe(200);
  });

  it('uma pessoa não alcança o cadastro nem os arquivos de outra', async () => {
    const other = await submitted(server);
    expect((await server.call('GET', '/v1/registration', { cookie: person.cookie })).body.id).toBe(person.id);
    expect((await server.call('GET', '/v1/registration/documents/crlv', { cookie: person.cookie })).status).toBe(404);
    await server.call('DELETE', '/v1/registration/documents/crlv', { cookie: person.cookie });
    expect((await server.call('GET', '/v1/registration/documents/crlv', { cookie: other.cookie })).status).toBe(200);
  });

  it('id que não é id vira 404, e não erro do banco', async () => {
    for (const id of ['1', "x' OR 1=1", '01a2bcbe-8038-7f6a-9f13-d6aba554e345']) {
      expect((await server.call('GET', `/v1/staff/registrations/${encodeURIComponent(id)}`, { cookie: staff })).status).toBe(404);
    }
  });

  it('tirar o acesso da equipe vale na hora', async () => {
    const someone = await approved(server, staff, {}).catch(() => null);
    expect(someone).toBeNull(); // o CPF do modelo já está em uso: serve só para provar que o índice segura
    await server.db.user.updateMany({ where: { isStaff: true }, data: { isStaff: false, whatsapp: '5511900000000' } });
    expect((await server.call('GET', '/v1/staff/summary', { cookie: staff })).status).toBe(403);
  });

  it('cabeçalhos: código do pedido, sem cache em rota com dado, e nada de cookie legível por script', async () => {
    const reply = await server.call('GET', '/v1/registration', { cookie: person.cookie });
    expect(reply.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(reply.headers['access-control-expose-headers']).toContain('x-request-id');
    expect(reply.headers['access-control-allow-origin']).toBe('http://localhost:3027');
    expect(reply.headers['cache-control']).toBe('no-store');
    expect((await server.call('GET', '/v1/pricing')).headers['cache-control']).toBe('public, max-age=300');
    expect((await server.call('GET', '/v1/cities?q=a')).headers['cache-control']).toBe('no-store');
  });
});
