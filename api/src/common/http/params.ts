import { Param, PipeTransform } from '@nestjs/common';
import { DOCUMENT_KINDS, DocumentKind } from '../../domain/registration/codes';
import { notFound } from '../errors/app-error';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Id malformado é "não existe", nunca um erro do banco. */
class UuidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!UUID.test(value)) throw notFound();
    return value.toLowerCase();
  }
}

class DocumentKindPipe implements PipeTransform<string, DocumentKind> {
  transform(value: string): DocumentKind {
    const kind = DOCUMENT_KINDS.find((k) => k === value);
    if (!kind) throw notFound();
    return kind;
  }
}

export const UuidParam = (name = 'id') => Param(name, new UuidPipe());
export const DocumentKindParam = () => Param('kind', new DocumentKindPipe());
