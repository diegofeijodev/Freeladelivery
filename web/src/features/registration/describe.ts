import { cityLabel } from '@/features/places/city';
import { fullYears } from '@/lib/checks';
import { isoToDate, maskCep, maskCpf, maskPhone, maskPlate } from '@/lib/masks';
import {
  COURSE_LABEL,
  EAR_LABEL,
  FUNCTION_LABEL,
  OWNERSHIP_LABEL,
  PERIODS,
  PERIOD_LABEL,
  PLATE_USE_LABEL,
  WEEKDAYS,
  WEEKDAY_LABEL,
  type Registration,
} from './codes';

const list = new Intl.ListFormat('pt-BR', { type: 'conjunction' });
/** "segunda, terça e sexta". */
export const joined = (items: readonly string[]): string => list.format(items);

/** "Jantar todos os dias", "Almoço: sábado e domingo". Uma linha por turno. */
export const slotLines = (slots: readonly string[]): string[] =>
  PERIODS.flatMap((period) => {
    const days = WEEKDAYS.filter((day) => slots.includes(`${day}_${period}`));
    if (days.length === 0) return [];
    if (days.length === WEEKDAYS.length) return [`${PERIOD_LABEL[period]} todos os dias`];
    return [`${PERIOD_LABEL[period]}: ${joined(days.map((day) => WEEKDAY_LABEL[day]))}`];
  });

export const functionNames = (functions: Registration['functions']): string => functions.map((f) => FUNCTION_LABEL[f]).join(', ');

type Line = [label: string, value: string];

export const personalLines = ({ personal, account }: Registration): Line[] => {
  if (!personal) {
    return [
      ...(account.cpf ? [['CPF', maskCpf(account.cpf)] satisfies Line] : []),
      ...(account.cep ? [['CEP', maskCep(account.cep)] satisfies Line] : []),
    ];
  }
  const { street, number, complement, district, city, cep } = personal.address;
  return [
    ['CPF', maskCpf(personal.cpf)],
    ['Nascimento', isoToDate(personal.birth_date)],
    ['Endereço', [`${street}, ${number}`, complement, district, cityLabel(city), `CEP ${maskCep(cep)}`].filter(Boolean).join(', ')],
  ];
};

export const cnhLines = ({ license }: Registration): Line[] =>
  license
    ? [
        ['Número da CNH', license.cnh_number],
        ['Categoria', license.cnh_category],
        ['Validade', isoToDate(license.cnh_expires_on)],
        ...(license.category_a_since ? [['Categoria A desde', isoToDate(license.category_a_since)] satisfies Line] : []),
        ['EAR', EAR_LABEL[license.ear]],
        ['Curso de motofrete', COURSE_LABEL[license.course_status]],
      ]
    : [];

export const motorcycleLines = ({ license }: Registration): Line[] => {
  if (!license) return [];
  const { model, year, plate, plate_use, ownership, owner_authorized } = license.motorcycle;
  return [
    ['Moto', `${model}, ${year}`],
    ['Placa', `${maskPlate(plate)}, ${PLATE_USE_LABEL[plate_use].toLowerCase()}`],
    ['A moto é', OWNERSHIP_LABEL[ownership].toLowerCase()],
    ...(ownership === 'own' ? [] : [['O dono autorizou', owner_authorized ? 'Sim' : 'Não'] satisfies Line]),
  ];
};

export const payoutLines = ({ payout }: Registration): Line[] =>
  payout
    ? [
        [`Pix (${{ cpf: 'CPF', phone: 'celular', email: 'e-mail', random: 'aleatória' }[payout.pix_key_type]})`, pixKey(payout)],
        ['Emergência', `${payout.emergency_name}, ${maskPhone(payout.emergency_phone)}`],
      ]
    : [];

const pixKey = ({ pix_key_type, pix_key }: NonNullable<Registration['payout']>): string =>
  pix_key_type === 'cpf' ? maskCpf(pix_key) : pix_key_type === 'phone' ? maskPhone(pix_key) : pix_key;

export const yearsOld = (birth: string, today: string): string => {
  const years = fullYears(birth, today);
  return years === 1 ? '1 ano' : `${years} anos`;
};
