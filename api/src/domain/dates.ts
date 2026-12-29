/** Data sem hora, sempre "AAAA-MM-DD". Nada aqui passa por fuso: comparar texto basta. */
export type Day = string;

const SAO_PAULO = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** O dia de hoje em Brasília. Não use `toISOString()`: depois das 21h ela já devolve amanhã. */
export const todaySp = (now: Date = new Date()): Day => SAO_PAULO.format(now);

export function isRealDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Anos completos entre dois dias. Quem nasceu em 29/02 completa ano em 01/03 nos anos comuns. */
export function fullYears(from: Day, to: Day): number {
  const years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  return to.slice(5) < from.slice(5) ? years - 1 : years;
}

/** Coluna DATE do Prisma vem como Date em UTC; o dia é a parte da frente do ISO. */
export function dayFromDb(value: Date): Day;
export function dayFromDb(value: Date | null): Day | null;
export function dayFromDb(value: Date | null): Day | null {
  return value?.toISOString().slice(0, 10) ?? null;
}
export const dayToDb = (value: Day): Date => new Date(`${value}T00:00:00Z`);

/** Mesmo dia, `years` anos depois. 29/02 em ano comum vira 01/03, igual a `fullYears`. */
export function addYears(day: Day, years: number): Day {
  const moved = `${String(Number(day.slice(0, 4)) + years).padStart(4, '0')}${day.slice(4)}`;
  return isRealDay(moved) ? moved : `${moved.slice(0, 4)}-03-01`;
}

export function addDays(day: Day, days: number): Day {
  const date = dayToDb(day);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "2026-12-28" vira "28/12/2026". */
export const brDay = (day: Day): string => day.split('-').reverse().join('/');
