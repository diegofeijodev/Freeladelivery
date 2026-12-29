import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { FastifyReply, FastifyRequest } from 'fastify';
import { AppError, FieldErrors } from './app-error';

type Wire = { status: number; code: string; message: string; fields?: FieldErrors };

const BY_STATUS: Record<number, [string, string]> = {
  400: ['BAD_REQUEST', 'Não entendemos o pedido. Confira os dados e tente de novo.'],
  401: ['UNAUTHENTICATED', 'Entre na sua conta para continuar.'],
  403: ['FORBIDDEN', 'Você não tem acesso a esta página.'],
  404: ['NOT_FOUND', 'Não encontramos o que você pediu.'],
  413: ['FILE_TOO_LARGE', 'O arquivo passa de 10 MB. Tire uma foto do documento e envie no lugar dele.'],
  415: ['UNSUPPORTED_MEDIA_TYPE', 'Este arquivo não serve. Envie foto JPG ou PNG, ou PDF.'],
  429: ['TOO_MANY_REQUESTS', 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'],
};

/** Toda resposta de erro sai como `{ error: { code, message, fields? } }`. Erro inesperado nunca mostra o texto interno. */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Erro');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const { status, ...error } = toWire(exception);
    if (status >= 500 && !leftMidway(exception)) {
      const request = http.getRequest<FastifyRequest>();
      // Só o nome e o código: a mensagem do banco pode trazer a linha recusada, com CPF e telefone.
      const { name, code, stack } = exception as { name?: string; code?: string; stack?: string };
      const where =
        stack
          ?.split('\n')
          .find((l) => l.includes('/src/'))
          ?.trim() ?? '';
      this.logger.error(`${request.id} ${request.method} ${request.routeOptions?.url ?? ''} ${name ?? 'Erro'} ${code ?? ''} ${where}`);
    }
    // A rota pode ter pedido cache público para a resposta certa; erro nunca fica guardado.
    void http.getResponse<FastifyReply>().status(status).header('Cache-Control', 'no-store').send({ error });
  }
}

/** A pessoa fechou a página ou perdeu o sinal no meio do envio. Não é defeito, e ninguém mais lê a resposta. */
const leftMidway = (exception: unknown): boolean => (exception as { code?: unknown } | null)?.code === 'ERR_STREAM_PREMATURE_CLOSE';

export function toWire(exception: unknown): Wire {
  if (exception instanceof AppError) {
    const { code, message, fields } = exception;
    return { status: exception.getStatus(), code, message, ...(fields && { fields }) };
  }
  if (exception instanceof ThrottlerException) return fromStatus(429);
  if (exception instanceof HttpException) return fromStatus(exception.getStatus());
  // Erros do próprio Fastify (corpo grande demais, JSON quebrado, tipo não aceito) trazem statusCode.
  const status = (exception as { statusCode?: unknown } | null)?.statusCode;
  return fromStatus(typeof status === 'number' && status >= 400 && status < 500 ? status : 500);
}

function fromStatus(status: number): Wire {
  const known = BY_STATUS[status];
  if (known) return { status, code: known[0], message: known[1] };
  if (status < 500) return { status, code: 'REQUEST_ERROR', message: BY_STATUS[400]![1] };
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Algo deu errado do nosso lado. Tente de novo em instantes.' };
}
