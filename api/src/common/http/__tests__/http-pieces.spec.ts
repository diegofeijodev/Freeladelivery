import { ArgumentsHost, Logger, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { AppError } from '../../errors/app-error';
import { HttpExceptionFilter, toWire } from '../../errors/http-exception.filter';
import { email } from '../fields';
import { AtOnce } from '../limits';
import { isForgedWrite } from '../origin';
import { ZodPipe } from '../zod';

describe('origem das escritas', () => {
  const allowed = ['https://site.test'];
  const check = (method: string, origin: string | undefined, viaCookie = true) => isForgedWrite({ method, origin, viaCookie }, allowed);

  it('aceita o nosso site e leituras', () => {
    expect(check('POST', 'https://site.test')).toBe(false);
    expect(check('GET', undefined)).toBe(false);
  });
  it('barra outro site, origem ausente e parecida', () => {
    expect(check('POST', 'https://mal.test')).toBe(true);
    expect(check('DELETE', undefined)).toBe(true);
    expect(check('PATCH', 'https://site.test.mal.test')).toBe(true);
    expect(check('POST', 'null')).toBe(true);
  });
  it('sem cookie, só o navegador de outro site é barrado', () => {
    expect(check('POST', undefined, false)).toBe(false);
    expect(check('POST', 'https://mal.test', false)).toBe(true);
  });
});

describe('validação', () => {
  const pipe = new ZodPipe(
    z
      .object({
        nome: z.string({ required_error: 'Escreva seu nome.' }),
        moto: z.object({ placa: z.string().length(7, 'Placa tem 7 letras e números.') }),
      })
      .strict(),
  );
  const fieldsOf = (value: unknown) => {
    try {
      pipe.transform(value);
    } catch (error) {
      return toWire(error);
    }
    throw new Error('era para recusar');
  };

  it('aponta cada campo, inclusive aninhado e desconhecido', () => {
    expect(fieldsOf({ moto: { placa: '1' }, papel: 'admin' })).toEqual({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Confira os campos marcados.',
      fields: { nome: 'Escreva seu nome.', 'moto.placa': 'Placa tem 7 letras e números.', papel: expect.any(String) },
    });
  });
  it('corpo vazio não derruba', () => expect(fieldsOf(undefined).status).toBe(422));
});

describe('formato do erro', () => {
  it('erro nosso passa inteiro', () => {
    expect(toWire(new AppError(409, 'CPF_TAKEN', 'Já existe.'))).toEqual({ status: 409, code: 'CPF_TAKEN', message: 'Já existe.' });
  });
  it('erro do framework vira texto em português', () => {
    expect(toWire(new NotFoundException('Cannot GET /x'))).toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Não encontramos o que você pediu.',
    });
    expect(toWire(Object.assign(new Error('too large'), { statusCode: 413 })).code).toBe('FILE_TOO_LARGE');
  });
  it('erro inesperado não vaza o texto interno', () => {
    const wire = toWire(new Error('Failing row contains (529.982.247-25)'));
    expect(wire.status).toBe(500);
    expect(JSON.stringify(wire)).not.toContain('529');
  });
  it('defeito vai para o log; sinal que caiu no meio do envio, não', () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const reply = { status: () => reply, header: () => reply, send: () => reply };
    const http = { getRequest: () => ({ id: '1', method: 'PUT' }), getResponse: () => reply };
    const host = { switchToHttp: () => http } as unknown as ArgumentsHost;

    new HttpExceptionFilter().catch(Object.assign(new Error('Premature close'), { code: 'ERR_STREAM_PREMATURE_CLOSE' }), host);
    expect(log).not.toHaveBeenCalled();
    new HttpExceptionFilter().catch(new Error('quebrou'), host);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

describe('pedido feito para travar o servidor', () => {
  it('e-mail gigante é recusado na hora', () => {
    const started = performance.now();
    expect(email.safeParse(`a@${'.'.repeat(65_000)}@`).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(100);
    expect(email.parse(' Joao@Exemplo.com ')).toBe('joao@exemplo.com');
  });
  it('envios ao mesmo tempo têm teto por pessoa e no total, e a vaga volta mesmo com erro', async () => {
    const uploads = new AtOnce(3, 2);
    const releases: (() => void)[] = [];
    const hold = (person: string) => uploads.run(person, () => new Promise<void>((done) => releases.push(done)));
    const running = [hold('ana'), hold('ana')];
    await expect(hold('ana')).rejects.toMatchObject({ code: 'UPLOAD_BUSY' });
    running.push(hold('bia'));
    await expect(hold('caio')).rejects.toMatchObject({ code: 'UPLOAD_BUSY' });
    releases.forEach((release) => release());
    await Promise.all(running);
    await expect(uploads.run('ana', () => Promise.reject(new Error('caiu')))).rejects.toThrow('caiu');
    await expect(Promise.all(['ana', 'ana', 'bia'].map((person) => uploads.run(person, async () => person)))).resolves.toHaveLength(3);
  });
});
