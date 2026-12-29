import { HttpException } from '@nestjs/common';

export type FieldErrors = Record<string, string>;

/** Erro com código estável e mensagem que a tela pode mostrar como está. */
export class AppError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly fields?: FieldErrors,
  ) {
    super({ code, message, fields }, status);
  }
}

export const notFound = (message = 'Não encontramos o que você pediu.') => new AppError(404, 'NOT_FOUND', message);
