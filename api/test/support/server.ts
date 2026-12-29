import { rmSync } from 'node:fs';
import { Test } from '@nestjs/testing';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { RouteOptions } from 'fastify';
import { APP_OPTIONS, configureApp, createAdapter } from '../../src/app';
import { AppModule } from '../../src/app.module';
import { SESSION_COOKIE } from '../../src/common/auth/session.service';
import { loadEnv } from '../../src/common/config/env';
import { PrismaService } from '../../src/common/database/prisma.service';
import { hashPassword } from '../../src/common/auth/password';
import { CEP_LOOKUP, CepUnavailable } from '../../src/ports/cep-lookup';
import { MAILER } from '../../src/ports/mailer';
import { TEST_DATABASE_URL, TEST_STORAGE, WEB } from './env';

export interface Reply {
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  text: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- o corpo é conferido campo a campo nos testes
  body: any;
  bytes: Buffer;
}

export interface Call {
  body?: unknown;
  cookie?: string;
  headers?: Record<string, string>;
  /** `null` manda sem `Origin`. */
  origin?: string | null;
}

export const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(600, 7)]);
export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(300, 3)]);
export const PDF = Buffer.from(`%PDF-1.7\n${'x'.repeat(400)}`);

export const PASSWORD = 'moto-vermelha-9';
export const STAFF_EMAIL = 'equipe@teste.local';

export class Server {
  readonly mails: { to: string; link: string }[] = [];
  mailerWorks = true;

  private constructor(
    readonly app: NestFastifyApplication,
    readonly db: PrismaService,
    readonly routes: { method: string; url: string }[],
  ) {}

  static async start(extraEnv: Record<string, string> = {}): Promise<Server> {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      STORAGE_DIR: TEST_STORAGE,
      WEB_URL: WEB,
      THROTTLE_DISABLED: 'true',
      ...extraEnv,
    });
    const env = loadEnv();
    const routes: { method: string; url: string }[] = [];
    const mailer = { canDeliver: true, sendPasswordReset: async (to: string, link: string) => void server.mails.push({ to, link }) };
    Object.defineProperty(mailer, 'canDeliver', { get: () => server.mailerWorks });
    const cep = {
      find: async (value: string) => {
        if (value === '00000000') return null;
        if (value === '99999999') throw new CepUnavailable();
        const cities: Record<string, number> = { '11111111': 1234567, '13201002': 3525904 };
        return { cep: value, street: 'Praça da Sé', district: 'Sé', cityId: cities[value] ?? 3550308 };
      },
    };
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER)
      .useValue(mailer)
      .overrideProvider(CEP_LOOKUP)
      .useValue(cep)
      .compile();
    const adapter = createAdapter(env);
    adapter.getInstance().addHook('onRoute', ({ method, url }: RouteOptions) => {
      for (const one of [method].flat()) if (one !== 'HEAD' && one !== 'OPTIONS') routes.push({ method: one, url });
    });
    const app = module.createNestApplication<NestFastifyApplication>(adapter, { ...APP_OPTIONS, logger: false });
    await configureApp(app, env);
    await app.init();
    await adapter.getInstance().ready();
    const server = new Server(app, app.get(PrismaService), routes);
    await server.reset();
    return server;
  }

  async stop(): Promise<void> {
    await this.app.close();
    rmSync(TEST_STORAGE, { recursive: true, force: true });
  }

  async reset(): Promise<void> {
    // Nada de TRUNCATE … CASCADE em users: ele leva junto pricing_versions, que aponta para quem publicou.
    await this.db.$transaction([
      this.db.pricingVersion.deleteMany({ where: { version: { gt: 1 } } }),
      this.db.auditEvent.deleteMany(),
      this.db.restaurantInterest.deleteMany(),
      this.db.professional.deleteMany(),
      this.db.user.deleteMany(),
    ]);
    rmSync(TEST_STORAGE, { recursive: true, force: true });
    this.mails.length = 0;
  }

  async call(method: string, url: string, { body, cookie, headers = {}, origin = WEB }: Call = {}): Promise<Reply> {
    const reply = await this.app.inject({
      method: method as 'GET',
      url,
      headers: {
        ...(origin && { origin }),
        ...(cookie && { cookie }),
        ...(body !== undefined && !headers['content-type'] && { 'content-type': 'application/json' }),
        ...headers,
      },
      ...(body !== undefined && { payload: body instanceof Buffer || typeof body === 'string' ? body : JSON.stringify(body) }),
    });
    const json = String(reply.headers['content-type'] ?? '').includes('json');
    return {
      status: reply.statusCode,
      headers: reply.headers,
      text: reply.body,
      body: json ? reply.json() : undefined,
      bytes: reply.rawPayload,
    };
  }

  upload(url: string, content: Buffer, { field = 'file', ...call }: Call & { field?: string } = {}): Promise<Reply> {
    const boundary = '----freela-delivery';
    const head = `--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="foto qualquer.exe"\r\nContent-Type: application/octet-stream\r\n\r\n`;
    const body = Buffer.concat([Buffer.from(head), content, Buffer.from(`\r\n--${boundary}--\r\n`)]);
    return this.call('PUT', url, { ...call, body, headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } });
  }

  /** Conta da equipe, como o comando `admin:create` faz. */
  async staff(): Promise<string> {
    await this.db.user.upsert({
      where: { email: STAFF_EMAIL },
      update: {},
      create: {
        email: STAFF_EMAIL,
        name: 'Equipe Teste',
        searchName: 'equipe teste',
        isStaff: true,
        passwordHash: await hashPassword(PASSWORD),
      },
    });
    return sessionOf(await this.call('POST', '/v1/auth/login', { body: { identifier: STAFF_EMAIL, password: PASSWORD } }));
  }
}

/** O par `nome=valor` do cookie de sessão, pronto para mandar de volta. */
export function sessionOf(reply: Reply): string {
  const raw = [reply.headers['set-cookie']].flat().find((c) => String(c).startsWith(`${SESSION_COOKIE}=`));
  if (!raw) throw new Error(`Sem cookie de sessão. ${reply.status} ${reply.text}`);
  return String(raw).split(';')[0]!;
}
