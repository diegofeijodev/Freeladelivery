import { z } from 'zod';
import { PASSWORD_MIN, fitsBcrypt } from '../auth/password';
import { isValidCpf, onlyDigits } from '../../domain/cpf';
import { isRealDay } from '../../domain/dates';
import { normalizeMobile } from '../../domain/phone';
import { tidy } from '../../domain/text';

/** Peças dos formulários. As frases são as de docs/design/textos.md. */

export const text = (message: string) => z.string({ required_error: message, invalid_type_error: message });

/** Uma linha de texto, sem espaço sobrando. */
export const line = (min: number, max: number, message: string) =>
  text(message)
    .transform(tidy)
    .pipe(z.string().min(min, message).max(max, `Use no máximo ${max} letras.`));

/** Texto livre que pode ficar vazio. Vazio vira nulo. */
export const optionalLine = (max: number) =>
  z
    .string()
    .nullish()
    .transform((value) => tidy(value ?? '') || null)
    .pipe(z.string().max(max, `Use no máximo ${max} letras.`).nullable());

/** Texto com formato próprio: diz uma coisa quando está vazio e outra quando está errado, e guarda já limpo. */
export const formatted = (empty: string, invalid: string, normalize: (value: string) => string | null) =>
  text(empty).transform((value, context) => {
    const clean = value.trim() ? normalize(value) : null;
    if (clean !== null) return clean;
    context.addIssue({ code: z.ZodIssueCode.custom, message: value.trim() ? invalid : empty });
    return z.NEVER;
  });

export const oneOf = <const T extends string>(values: readonly [T, ...T[]], message: string) =>
  z.enum(values, { errorMap: () => ({ message }) });

/** Lista sem repetição, na ordem oficial. */
export const listOf = <const T extends string>(values: readonly [T, ...T[]], message: string) =>
  z
    .array(oneOf(values, message), { required_error: message, invalid_type_error: message })
    .min(1, message)
    .max(values.length, message)
    .refine((list) => new Set(list).size === list.length, message)
    .transform((list) => values.filter((value) => list.includes(value)));

export const integer = (min: number, max: number, message: string) =>
  z.number({ required_error: message, invalid_type_error: message }).int(message).min(min, message).max(max, message);

export const flag = z.boolean({ required_error: 'Marque sim ou não.', invalid_type_error: 'Marque sim ou não.' });

export const day = (message: string) => text(message).refine(isRealDay, message);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMAIL_INVALID = 'Confira o e-mail. Ele precisa ter @ e um final, como nome@exemplo.com.';

export const cityId = integer(1_000_000, 9_999_999, 'Escolha a cidade na lista.');

export const email = formatted('Digite seu e-mail.', EMAIL_INVALID, (value) => {
  const clean = value.trim().toLowerCase();
  // O tamanho vem antes: em um texto de 64 KB, a expressão prende o servidor por segundos.
  return clean.length <= 160 && EMAIL.test(clean) ? clean : null;
});

export const mobile = formatted(
  'Digite seu WhatsApp com DDD.',
  'Confira o WhatsApp. Ele tem DDD e 9 números, como (11) 98765-4321.',
  normalizeMobile,
);

export const cpf = formatted('Digite seu CPF.', 'Confira o CPF. Algum número não bate.', (value) =>
  isValidCpf(value) ? onlyDigits(value) : null,
);

export const CEP_INVALID = 'Digite o CEP com 8 números.';
export const cep = formatted(CEP_INVALID, CEP_INVALID, (value) => (onlyDigits(value).length === 8 ? onlyDigits(value) : null));

export const fullName = formatted('Digite seu nome completo.', 'Digite nome e sobrenome, como estão no seu documento.', (value) => {
  const clean = tidy(value);
  return clean.length >= 5 && clean.length <= 120 && clean.includes(' ') ? clean : null;
});

export const newPassword = text('Crie uma senha.')
  .min(1, 'Crie uma senha.')
  .min(PASSWORD_MIN, 'Use pelo menos 8 letras, números ou sinais.')
  .refine(fitsBcrypt, 'Esta senha é longa demais. Use uma menor.');

/** Objeto que recusa campo desconhecido, como pede o contrato. `missing` é a frase para quando o objeto inteiro não veio. */
export const body = <T extends z.ZodRawShape>(shape: T, missing?: string) =>
  z.object(shape, { required_error: missing }).strict('Campo desconhecido.');

export const pageQuery = {
  page: z.coerce
    .number({ invalid_type_error: 'Página inválida.' })
    .int('Página inválida.')
    .min(1, 'Página inválida.')
    .max(1_000_000, 'Página inválida.')
    .default(1),
  page_size: z.coerce
    .number({ invalid_type_error: 'Use de 1 a 100.' })
    .int('Use de 1 a 100.')
    .min(1, 'Use de 1 a 100.')
    .max(100, 'Use de 1 a 100.')
    .default(25),
};
