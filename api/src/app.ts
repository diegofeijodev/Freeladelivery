import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import { Logger } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import type { AuthedRequest } from './common/auth/auth.decorators';
import { Env, allowedOrigins } from './common/config/env';
import { uuidv7 } from './domain/uuid';

const JSON_LIMIT = 64 * 1024;
/** Tempo para um pedido chegar inteiro. O Fastify deixa sem prazo, e um envio parado seguraria a memória para sempre. */
const REQUEST_TIMEOUT_MS = 5 * 60_000;
export const FILE_LIMIT = 10 * 1024 * 1024;

/** Sem o leitor de formulário comum do Nest: é o tipo de corpo que outro site manda sem pedir licença. JSON o Fastify já lê. */
export const APP_OPTIONS = { bodyParser: false } as const;

export const createAdapter = (env: Env): FastifyAdapter =>
  new FastifyAdapter({
    bodyLimit: JSON_LIMIT,
    requestTimeout: REQUEST_TIMEOUT_MS,
    // Lista de endereços, e não quantidade: o Fastify 5 ignora número, porque quem chega direto escolheria o próprio IP.
    trustProxy: env.TRUSTED_PROXIES ?? false,
    genReqId: () => uuidv7(),
  });

/** Tudo que o servidor precisa antes de atender. Os testes de ponta a ponta montam o mesmo servidor por aqui. */
export async function configureApp(app: NestFastifyApplication, env: Env): Promise<void> {
  const fastify = app.getHttpAdapter().getInstance();

  await app.register(helmet, { contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: FILE_LIMIT, files: 1, fields: 0, parts: 2 } });
  app.enableCors({
    origin: allowedOrigins(env),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    // Sem isto o navegador não deixa a tela ler o código do erro nem o nome da planilha.
    exposedHeaders: ['x-request-id', 'content-disposition'],
    maxAge: 600,
  });

  fastify.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
    // Resposta com dado de pessoa não fica guardada. As rotas públicas que podem ficar trocam este cabeçalho.
    reply.header('Cache-Control', 'no-store');
  });

  const access = new Logger('Acesso');
  fastify.addHook('onResponse', async (request, reply) => {
    // Sem corpo, sem consulta e com o modelo da rota no lugar do endereço: CPF e telefone não chegam ao log.
    access.log({
      request_id: request.id,
      user_id: (request as AuthedRequest).user?.id ?? null,
      method: request.method,
      route: request.routeOptions.url ?? null,
      status: reply.statusCode,
      ms: Math.round(reply.elapsedTime),
    });
  });
}
