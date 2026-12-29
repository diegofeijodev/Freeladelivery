import { Server } from './support/server';

const RESTAURANT = {
  restaurant_name: 'Cantina do Zé',
  cnpj: '49.745.133/0001-86',
  contact_name: 'José Alves',
  whatsapp: '(11) 4521-9999',
  email: 'ze@cantina.local',
  city_id: 3525904,
  functions: ['courier', 'helper'],
  busy_days: ['fri', 'sat'],
  couriers_per_day: 3,
  website: '',
};
const PRICING = {
  base_version: 1,
  shift_hours: 6,
  arrival_cents: 9000,
  app_fee_cents: 1200,
  pix_fee_cents: 0,
  insurance_fee_cents: 0,
  bands: [
    { max_km: 3, cents: 500 },
    { max_km: 6, cents: 800 },
  ],
  reason: 'Seguro sem apólice',
};

describe('restaurantes e valores', () => {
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

  const send = (changes: Record<string, unknown> = {}) =>
    server.call('POST', '/v1/restaurant-interests', { body: { ...RESTAURANT, ...changes } });

  it('guarda o contato sem conta; repetido e robô recebem a mesma resposta sem gravar', async () => {
    for (const changes of [{}, {}, { website: 'http://robo', cnpj: '11.222.333/0001-81' }]) {
      const reply = await send(changes);
      expect([reply.status, reply.text]).toEqual([204, '']);
    }
    const rows = await server.db.restaurantInterest.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ cnpj: '49745133000186', whatsapp: '551145219999', couriersPerDay: 3, status: 'new' });
  });

  it('recusa CNPJ errado e motoboy sem quantidade; quem não quer motoboy grava zero', async () => {
    const bad = await send({ cnpj: '49.745.133/0001-87' });
    expect(Object.keys(bad.body.error.fields)).toEqual(['cnpj']);
    expect(Object.keys((await send({ couriers_per_day: 0 })).body.error.fields)).toEqual(['couriers_per_day']);
    expect((await send({ functions: ['helper'], couriers_per_day: 7 })).status).toBe(204);
    expect((await server.db.restaurantInterest.findFirstOrThrow()).couriersPerDay).toBe(0);
  });

  it('a equipe acha, anota e exporta; a anotação não vai para o histórico', async () => {
    await send();
    const found = await server.call('GET', '/v1/staff/restaurant-interests?q=jose', { cookie: staff });
    expect(found.body).toMatchObject({ total: 1, items: [{ restaurant_name: 'Cantina do Zé', city: { state: 'SP' } }] });
    const { id } = found.body.items[0];
    const patched = await server.call('PATCH', `/v1/staff/restaurant-interests/${id}`, {
      cookie: staff,
      body: { status: 'contacted', note: 'Falar com o José na segunda' },
    });
    expect(patched.body).toMatchObject({ status: 'contacted', note: 'Falar com o José na segunda' });
    const event = await server.db.auditEvent.findFirstOrThrow({ where: { action: 'restaurant_updated' } });
    expect(event.data).toEqual({ status: 'contacted', note_changed: true });
    const csv = await server.call('GET', '/v1/staff/restaurant-interests/export', { cookie: staff });
    expect(csv.text).toContain('49.745.133/0001-86');
    expect((await server.call('PATCH', `/v1/staff/restaurant-interests/${id}`, { cookie: staff, body: {} })).status).toBe(422);
  });

  it('valores: a versão publicada aparece no site e a antiga fica no histórico', async () => {
    const before = await server.call('GET', '/v1/pricing');
    expect(before.body).toMatchObject({ version: 1, arrival_cents: 8000 });
    const published = await server.call('POST', '/v1/staff/pricing', { cookie: staff, body: PRICING });
    expect(published.status).toBe(201);
    expect(published.body.current).toMatchObject({ version: 2, reason: 'Seguro sem apólice', published_by: 'Equipe Teste' });
    expect(published.body.history.map((v: { version: number }) => v.version)).toEqual([1]);
    const now = await server.call('GET', '/v1/pricing');
    expect(now.body).toMatchObject({ version: 2, arrival_cents: 9000, insurance_fee_cents: 0 });
    expect(now.body).not.toHaveProperty('published_by');
  });

  it('valores: botão tocado cinco vezes publica uma versão', async () => {
    const replies = await Promise.all(
      Array.from({ length: 5 }, () => server.call('POST', '/v1/staff/pricing', { cookie: staff, body: PRICING })),
    );
    expect(replies.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(await server.db.pricingVersion.count()).toBe(2);
  });

  it('valores: faixa fora de ordem, repetida ou negativa não publica', async () => {
    const publish = (changes: Record<string, unknown>) =>
      server.call('POST', '/v1/staff/pricing', { cookie: staff, body: { ...PRICING, ...changes } });
    for (const bands of [
      [],
      [
        { max_km: 6, cents: 800 },
        { max_km: 3, cents: 900 },
      ],
      [
        { max_km: 3, cents: 1 },
        { max_km: 3, cents: 2 },
      ],
      [{ max_km: 3, cents: -1 }],
    ]) {
      expect((await publish({ bands })).status).toBe(422);
    }
    expect((await publish({ reason: '' })).status).toBe(422);
    expect(await server.db.pricingVersion.count()).toBe(1);
  });

  it('saúde responde e corpo que não é JSON não derruba nada', async () => {
    expect((await server.call('GET', '/health')).status).toBe(200);
    const broken = await server.call('POST', '/v1/auth/login', { body: '{"identifier":', headers: { 'content-type': 'application/json' } });
    expect(broken.status).toBe(400);
    expect(broken.body.error).toHaveProperty('message');
    const big = await server.call('POST', '/v1/auth/login', { body: { identifier: 'x'.repeat(70_000), password: 'y' } });
    expect(big.status).toBe(413);
  });
});

describe('limite de chamadas', () => {
  let server: Server;
  beforeAll(async () => {
    server = await Server.start({ THROTTLE_DISABLED: 'false' });
  });
  afterAll(() => server.stop());

  it('o login para na 11ª tentativa do mesmo endereço em um minuto', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      statuses.push((await server.call('POST', '/v1/auth/login', { body: { identifier: 'ninguem@teste.local', password: 'x' } })).status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });

  it('inventar X-Forwarded-For não zera a conta de quem chega direto', async () => {
    const reply = await server.call('POST', '/v1/auth/login', {
      body: { identifier: 'ninguem@teste.local', password: 'x' },
      headers: { 'x-forwarded-for': '203.0.113.9' },
    });
    expect([reply.status, reply.body.error.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
  });
});
