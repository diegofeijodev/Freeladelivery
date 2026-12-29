import { Body, Injectable, PipeTransform, Query } from '@nestjs/common';
import { ZodTypeAny, z } from 'zod';
import { AppError, FieldErrors } from '../errors/app-error';

/** Uma mensagem por campo, a primeira. O caminho aninhado vira `motorcycle.plate`. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of error.issues) {
    const paths = issue.code === 'unrecognized_keys' ? issue.keys.map((k) => [...issue.path, k]) : [issue.path];
    for (const path of paths) fields[path.join('.') || '_'] ??= issue.message;
  }
  return fields;
}

@Injectable()
export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodTypeAny) {}

  transform(value: unknown): unknown {
    const parsed = this.schema.safeParse(value ?? {});
    if (parsed.success) return parsed.data;
    throw new AppError(422, 'VALIDATION_ERROR', 'Confira os campos marcados.', fieldErrors(parsed.error));
  }
}

export const ZodBody = (schema: ZodTypeAny) => Body(new ZodPipe(schema));
export const ZodQuery = (schema: ZodTypeAny) => Query(new ZodPipe(schema));
