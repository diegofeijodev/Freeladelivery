import { onlyDigits } from './cpf';

const AREA_CODES = new Set(
  (
    '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 ' +
    '71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'
  ).split(' '),
);

/** Celular brasileiro em um formato só, `5511987654321`. Aceita com ou sem +55, zero na frente e pontuação. Senão, null. */
export function normalizeMobile(value: string): string | null {
  const local = toLocalDigits(value);
  return local.length === 11 && local[2] === '9' && AREA_CODES.has(local.slice(0, 2)) ? `55${local}` : null;
}

/** Celular ou fixo: serve para o contato de emergência e o telefone da loja. */
export function normalizePhone(value: string): string | null {
  const local = toLocalDigits(value);
  if (!AREA_CODES.has(local.slice(0, 2))) return null;
  if (local.length === 10 && /[2-5]/.test(local[2] ?? '')) return `55${local}`;
  return normalizeMobile(value);
}

function toLocalDigits(value: string): string {
  let digits = onlyDigits(value).replace(/^0+/, '');
  if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
  return digits;
}

/** "5511987654321" vira "(11) 98765-4321". O texto com parênteses também impede o Excel de tratar o número como conta. */
export function formatPhone(value: string | null): string {
  const digits = (value ?? '').replace(/^55/, '');
  if (digits.length < 10) return value ?? '';
  return `(${digits.slice(0, 2)}) ${digits.slice(2, -4)}-${digits.slice(-4)}`;
}
