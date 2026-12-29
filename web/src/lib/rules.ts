import { z } from 'zod';
import { dateToIso, digits } from './masks';
import { isEmail, isMobile, isPhone, isValidCnpj, isValidCpf } from './checks';

/** Regras de campo com as frases de docs/design/textos.md. Repetem as da API só para avisar antes de enviar. */
const required = (empty: string, valid: (value: string) => boolean, wrong: string) =>
  z.string().superRefine((value, context) => {
    const message = !value.trim() ? empty : valid(value) ? null : wrong;
    if (message) context.addIssue({ code: z.ZodIssueCode.custom, message });
  });

export const filled = (message: string, min = 1) => z.string().refine((value) => value.trim().length >= min, message);
export const mobileRule = required(
  'Digite seu WhatsApp com DDD.',
  isMobile,
  'Confira o WhatsApp. Ele tem DDD e 9 números, como (11) 98765-4321.',
);
export const emailRule = required('Digite seu e-mail.', isEmail, 'Confira o e-mail. Ele precisa ter @ e um final, como nome@exemplo.com.');
export const nameRule = required(
  'Digite seu nome completo.',
  (value) => value.trim().split(/\s+/).length > 1,
  'Digite nome e sobrenome, como estão no seu documento.',
);
export const phoneRule = z.string().refine(isPhone, 'Confira o telefone. Ele precisa ter DDD.');
export const cpfRule = required('Digite seu CPF.', isValidCpf, 'Confira o CPF. Algum número não bate.');
export const CEP_SHORT = 'Digite o CEP com 8 números.';
export const cepRule = z.string().refine((value) => digits(value).length === 8, CEP_SHORT);
export const cnpjRule = required('Digite o CNPJ.', isValidCnpj, 'Confira o CNPJ. Algum número ou letra não bate.');
export const newPasswordRule = z.string().superRefine((value, context) => {
  const message = !value
    ? 'Crie uma senha.'
    : value.length < 8
      ? 'Use pelo menos 8 letras, números ou sinais.'
      : new TextEncoder().encode(value).length > 72
        ? 'Esta senha é longa demais. Use uma menor.'
        : null;
  if (message) context.addIssue({ code: z.ZodIssueCode.custom, message });
});
export const cityRule = z
  .object({ id: z.number(), name: z.string(), state: z.string() })
  .nullable()
  .superRefine((value, context) => {
    if (!value) context.addIssue({ code: z.ZodIssueCode.custom, message: 'Escolha a cidade na lista.' });
  });
/**
 * Opção obrigatória que começa sem nada escolhido. Feita com regra própria, e não com `z.enum`: a falha do enum interrompe a
 * conferência do formulário inteiro, e a pessoa veria os outros erros só na segunda tentativa.
 */
export const choiceRule = <const T extends string>(options: readonly T[], message: string) =>
  z.custom<T | null>().superRefine((value, context) => {
    if (!value || !options.includes(value)) context.addIssue({ code: z.ZodIssueCode.custom, message });
  }) as unknown as z.ZodType<T, z.ZodTypeDef, T | null>;

/** Data digitada "05/03/1995". `problem` recebe o dia já lido e devolve a frase do erro, se houver. */
export const dateRule = (invalid: string, problem: (iso: string) => string | null = () => null) =>
  z.string().superRefine((value, context) => {
    const iso = dateToIso(value);
    const message = iso ? problem(iso) : invalid;
    if (message) context.addIssue({ code: z.ZodIssueCode.custom, message });
  });
