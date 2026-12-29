import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ANSWER_LIMIT_MS, api, ApiError, apiVoid } from './api';

const answer = (response: Response | Error) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => (response instanceof Error ? Promise.reject(response) : response)),
  );
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => Promise.reject(new Error('era para falhar')),
    (e: unknown) => e as ApiError,
  );

describe('chamadas à API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('leva o erro da API com o campo', async () => {
    answer(
      Response.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Confira os campos marcados.', fields: { cpf: 'CPF inválido.' } } },
        { status: 422 },
      ),
    );
    expect(await failure(api('/x', z.unknown()))).toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
      fields: { cpf: 'CPF inválido.' },
      offline: false,
    });
  });
  it('sem internet vira aviso claro', async () => {
    answer(new TypeError('Failed to fetch'));
    const error = await failure(apiVoid('/x', { method: 'POST' }));
    expect(error.offline).toBe(true);
    expect(error.message).toContain('Sem conexão');
  });
  it('pedido parado vira falta de conexão; cancelado por quem chamou continua cancelado', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_: string, { signal }: RequestInit) =>
          new Promise((_, reject) => signal?.addEventListener('abort', () => reject(new DOMException('fim', 'AbortError')))),
      ),
    );
    const stuck = failure(api('/x', z.unknown()));
    await vi.advanceTimersByTimeAsync(ANSWER_LIMIT_MS);
    expect((await stuck).offline).toBe(true);
    const caller = new AbortController();
    const cancelled = failure(api('/x', z.unknown(), { signal: caller.signal }));
    caller.abort();
    expect((await cancelled).name).toBe('AbortError');
    vi.useRealTimers();
  });
  it('página de erro do servidor (não JSON) não quebra a tela', async () => {
    answer(new Response('<html>502</html>', { status: 502 }));
    expect(await failure(api('/x', z.unknown()))).toMatchObject({ status: 502, code: 'UNKNOWN' });
  });
  it('recusa resposta fora do combinado', async () => {
    answer(Response.json({ id: 1 }));
    await expect(api('/x', z.object({ id: z.string() }))).rejects.toThrow();
  });
  it('JSON leva o tipo; arquivo deixa o navegador montar', async () => {
    answer(Response.json({}));
    await api('/x', z.unknown(), { method: 'POST', body: { a: 1 } });
    await api('/x', z.unknown(), { method: 'POST', body: new FormData() }).catch(() => undefined);
    const calls = vi.mocked(fetch).mock.calls;
    expect(calls[0]?.[1]).toMatchObject({ body: '{"a":1}', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
    expect(calls[1]?.[1]?.headers).toBeUndefined();
  });
});
