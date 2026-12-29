/**
 * Máscaras só para mostrar. Cada uma recebe o texto como a pessoa digitou (com ou sem pontuação, colado inteiro ou pela
 * metade) e devolve formatado. O que vai para a API é limpo lá.
 */
export const digits = (value: string): string => value.replace(/\D/g, '');

/** Encaixa os números no molde e para onde eles acabam: `fill('529982', '###.###.###-##')` dá `529.982`. */
function fill(numbers: string, mold: string): string {
  let out = '';
  let used = 0;
  for (const slot of mold) {
    if (used >= numbers.length) break;
    out += slot === '#' ? numbers[used++] : slot;
  }
  return out;
}

export const maskCpf = (value: string): string => fill(digits(value), '###.###.###-##');
export const maskCep = (value: string): string => fill(digits(value), '#####-###');
export const maskDate = (value: string): string => fill(digits(value), '##/##/####');

/** Aceita número colado com +55 ou zero na frente. O DDD 55 (Santa Maria, RS) não é confundido com o país. */
export function maskPhone(value: string): string {
  let numbers = digits(value).replace(/^0+/, '');
  if (numbers.length > 11 && numbers.startsWith('55')) numbers = numbers.slice(2);
  return fill(numbers, numbers.length > 10 ? '(##) #####-####' : '(##) ####-####');
}

/** CNPJ antigo ou o novo, com letras nas 12 primeiras posições. */
export function maskCnpj(value: string): string {
  const clean = value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, 14);
  return fill(clean, '##.###.###/####-##');
}

export const maskPlate = (value: string): string =>
  value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, 7);

/** "28/12/2026" vira "2026-12-28". Data incompleta ou que não existe devolve null. */
export function dateToIso(value: string): string | null {
  const [, day, month, year] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value) ?? [];
  if (!day) return null;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}

/** "2026-12-28" vira "28/12/2026", sem passar por fuso. */
export const isoToDate = (iso: string | null | undefined): string => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
