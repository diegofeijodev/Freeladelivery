import { z } from 'zod';
import {
  body,
  cityId,
  day,
  email,
  flag,
  formatted,
  fullName,
  integer,
  line,
  listOf,
  mobile,
  oneOf,
  optionalLine,
  text,
} from '../../common/http/fields';
import { isValidCpf, onlyDigits } from '../../domain/cpf';
import { addYears, fullYears, todaySp } from '../../domain/dates';
import { normalizePhone } from '../../domain/phone';
import { PIX_KEY_TYPES, normalizePixKey } from '../../domain/pix';
import { normalizePlate } from '../../domain/plate';
import {
  AVAILABILITY_SLOTS,
  AvailabilitySlot,
  CNH_CATEGORIES,
  COURSE_STATUSES,
  EAR_ANSWERS,
  JOB_FUNCTIONS,
  MOTORCYCLE_OWNERSHIPS,
  PLATE_USES,
  hasCategoryA,
} from '../../domain/registration/codes';

const issue = (context: z.RefinementCtx, path: (string | number)[], message: string) =>
  context.addIssue({ code: z.ZodIssueCode.custom, path, message });

export const accountPatch = body({
  name: fullName.optional(),
  whatsapp: mobile.optional(),
  city_id: cityId.optional(),
  email: email.optional(),
  whatsapp_opt_in: flag.optional(),
  password: z.string().max(200, 'Senha não confere. Tente de novo.').optional(),
}).superRefine(({ password: _, ...changes }, context) => {
  if (Object.values(changes).every((value) => value === undefined)) issue(context, [], 'Mude pelo menos um campo.');
});
export type AccountPatch = z.infer<typeof accountPatch>;

export const functionsBody = body({ functions: listOf(JOB_FUNCTIONS, 'Escolha pelo menos uma função.') });
export type FunctionsBody = z.infer<typeof functionsBody>;

const CPF_INVALID = 'Confira o CPF. Algum número não bate.';
const BIRTH_INVALID = 'Digite dia, mês e ano do nascimento, como 05/03/1995.';
const CEP_INVALID = 'Digite o CEP com 8 números.';

export const personalBody = body({
  cpf: formatted('Digite seu CPF.', CPF_INVALID, (value) => (isValidCpf(value) ? onlyDigits(value) : null)),
  birth_date: day(BIRTH_INVALID).superRefine((birth, context) => {
    const age = fullYears(birth, todaySp());
    if (age > 100 || age < 0) issue(context, [], BIRTH_INVALID);
    else if (age < 18) issue(context, [], 'O cadastro é para quem tem 18 anos ou mais.');
  }),
  address: body({
    cep: formatted(CEP_INVALID, CEP_INVALID, (value) => (onlyDigits(value).length === 8 ? onlyDigits(value) : null)),
    street: line(2, 160, 'Digite a rua.'),
    number: line(1, 10, 'Digite o número. Se não tiver, escreva S/N.'),
    complement: optionalLine(80),
    district: line(2, 80, 'Digite o bairro.'),
    city_id: cityId,
  }),
});
export type PersonalBody = z.infer<typeof personalBody>;

const EXPIRY_INVALID = 'Digite a validade como está na CNH, com dia, mês e ano.';
const YEAR_INVALID = 'Confira o ano da moto. Ele tem 4 números.';

export const licenseBody = body({
  cnh_number: formatted('Digite o número de registro da CNH.', 'Confira o número da CNH. Ele tem 11 números.', (value) =>
    onlyDigits(value).length === 11 ? onlyDigits(value) : null,
  ),
  cnh_category: oneOf(CNH_CATEGORIES, 'Escolha a categoria que está na sua CNH.'),
  // Pode estar no passado: a equipe confere no documento se a CNH ainda vale.
  cnh_expires_on: day(EXPIRY_INVALID).refine((date) => date >= '2000-01-01' && date <= addYears(todaySp(), 11), EXPIRY_INVALID),
  category_a_since: day('Digite a data em que você tirou a categoria A.').nullish(),
  ear: oneOf(EAR_ANSWERS, 'Diga se sua CNH tem a EAR. Se tiver dúvida, marque "Não sei".'),
  course_status: oneOf(COURSE_STATUSES, 'Escolha como está o seu curso hoje.'),
  motorcycle: body({
    ownership: oneOf(MOTORCYCLE_OWNERSHIPS, 'Diga de quem é a moto.'),
    owner_authorized: z.boolean({ invalid_type_error: 'Diga se o dono autorizou o uso para entregas.' }).nullish(),
    plate_use: oneOf(PLATE_USES, 'Diga se a placa é particular ou de aluguel.'),
    model: line(2, 60, 'Digite a marca e o modelo, como Honda CG 160.'),
    year: integer(1950, 2100, YEAR_INVALID).refine((year) => year <= Number(todaySp().slice(0, 4)) + 1, YEAR_INVALID),
    plate: formatted('Digite a placa da moto.', 'Confira a placa. Ela é como ABC1234 ou ABC1D23.', normalizePlate),
  }).superRefine(({ ownership, owner_authorized }, context) => {
    if (ownership !== 'own' && typeof owner_authorized !== 'boolean') {
      issue(context, ['owner_authorized'], 'Diga se o dono autorizou o uso para entregas.');
    }
  }),
}).superRefine(({ cnh_category, category_a_since }, context) => {
  if (!hasCategoryA(cnh_category)) return;
  if (!category_a_since) issue(context, ['category_a_since'], 'Digite a data em que você tirou a categoria A.');
  else if (category_a_since > todaySp()) issue(context, ['category_a_since'], 'Esta data ainda não chegou. Confira o ano.');
});
export type LicenseBody = z.infer<typeof licenseBody>;

const RADIUS_MISSING = 'Escolha até que distância você aceita entregar.';
export const RADIUS_REQUIRED = { radius_km: RADIUS_MISSING };

export const availabilityBody = body({
  slots: listOf(AVAILABILITY_SLOTS as [AvailabilitySlot, ...AvailabilitySlot[]], 'Marque pelo menos um horário em que você pode.'),
  radius_km: integer(1, 50, RADIUS_MISSING).nullish(),
});
export type AvailabilityBody = z.infer<typeof availabilityBody>;

const PIX_KEY_INVALID = {
  cpf: 'Confira a chave. Ela precisa ser um CPF, com 11 números.',
  phone: 'Confira a chave. Ela precisa ser um celular com DDD.',
  email: 'Confira a chave. Ela precisa ser um e-mail completo.',
  random: 'Confira a chave aleatória. Copie no aplicativo do banco e cole aqui.',
};

export const payoutBody = body({
  pix_key_type: oneOf(PIX_KEY_TYPES, 'Escolha o tipo da sua chave Pix.'),
  pix_key: text('Digite a chave Pix.'),
  emergency_name: line(2, 80, 'Digite o nome de quem devemos chamar.'),
  emergency_phone: formatted('Confira o telefone. Ele precisa ter DDD.', 'Confira o telefone. Ele precisa ter DDD.', normalizePhone),
}).transform((value, context) => {
  const pix_key = normalizePixKey(value.pix_key_type, value.pix_key);
  if (pix_key !== null) return { ...value, pix_key };
  issue(context, ['pix_key'], PIX_KEY_INVALID[value.pix_key_type]);
  return z.NEVER;
});
export type PayoutBody = z.infer<typeof payoutBody>;
