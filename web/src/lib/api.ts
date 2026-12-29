import type { ZodType, ZodTypeDef } from 'zod';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3017').replace(/\/$/, '');

/** Falha que a tela pode mostrar: `message` já vem em português e `fields` aponta o campo. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    /** Vem do cabeçalho `x-request-id`. É o que a equipe usa para achar o erro no log. */
    readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Não chegou resposta: sem sinal, servidor fora. Vale tentar de novo sem mexer em nada. */
  get offline(): boolean {
    return this.status === 0;
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

/** Sinal fraco pode deixar o pedido parado sem erro. Passado este tempo sem resposta, vira "Sem conexão". */
export const ANSWER_LIMIT_MS = 30_000;

async function send(path: string, { method = 'GET', body, signal }: Options): Promise<Response> {
  const isForm = body instanceof FormData;
  // Controle próprio em vez de `AbortSignal.any`, que falta em aparelho mais antigo.
  const request = new AbortController();
  const timer = setTimeout(() => request.abort(), ANSWER_LIMIT_MS);
  if (signal?.aborted) request.abort();
  signal?.addEventListener('abort', () => request.abort(), { once: true });
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal: request.signal,
      credentials: 'include',
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, 'OFFLINE', OFFLINE_MESSAGE);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw await toApiError(response);
  return response;
}

export const OFFLINE_MESSAGE = 'Sem conexão. Confira a internet e tente de novo.';

/** Também usado pelo envio de arquivo, que não passa por `fetch`. */
export function errorFrom(status: number, body: unknown, requestId: string | null): ApiError {
  const { error } = (body ?? {}) as { error?: { code?: string; message?: string; fields?: Record<string, string> } };
  const { code = 'UNKNOWN', message = 'Algo deu errado do nosso lado. Tente de novo em instantes.', fields } = error ?? {};
  return new ApiError(status, code, message, fields, requestId);
}

const toApiError = async (response: Response) =>
  errorFrom(response.status, await response.json().catch(() => null), response.headers.get('x-request-id'));

/** Chamada com resposta conferida. Resposta fora do combinado é defeito nosso e falha aqui, não no meio da tela. */
export async function api<T>(path: string, schema: ZodType<T, ZodTypeDef, unknown>, options: Options = {}): Promise<T> {
  const response = await send(path, options);
  return schema.parse(await response.json());
}

/** Para as rotas que respondem 204. */
export async function apiVoid(path: string, options: Options): Promise<void> {
  await send(path, options);
}

/** Arquivo que exige login: documento ou planilha. */
export async function apiBlob(path: string, signal?: AbortSignal): Promise<{ blob: Blob; name: string | null }> {
  const response = await send(path, { signal });
  const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? null;
  return { blob: await response.blob(), name };
}
