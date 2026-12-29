const SP = 'America/Sao_Paulo';
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: SP, year: 'numeric', month: '2-digit', day: '2-digit' });
const TIME = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Dia no horário de Brasília, "2026-12-29". */
export const spDay = (at: string | Date): string => DAY.format(new Date(at));
export const today = (): string => spDay(new Date());

const shift = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export const fullDay = (at: string | Date): string => spDay(at).split('-').reverse().join('/');
/** "28/12". */
export const shortDay = (at: string | Date): string => fullDay(at).slice(0, 5);
/** "14h32". */
export const clock = (at: string | Date): string => TIME.format(new Date(at)).replace(':', 'h');

/** "hoje", "ontem" ou "28/12"; com o ano quando não é o deste ano. */
export function recentDay(at: string | Date, now: string = today()): string {
  const day = spDay(at);
  if (day === now) return 'hoje';
  if (day === shift(now, -1)) return 'ontem';
  return day.slice(0, 4) === now.slice(0, 4) ? shortDay(at) : fullDay(at);
}
/** Para depois de "em": "hoje" e "ontem" não levam a preposição. */
export const sentOn = (at: string): string => {
  const day = recentDay(at);
  return day === 'hoje' || day === 'ontem' ? `Enviado ${day}` : `Enviado em ${day}`;
};

export const daysBetween = (from: string | Date, to: string | Date): number =>
  Math.round((Date.parse(`${spDay(to)}T00:00:00Z`) - Date.parse(`${spDay(from)}T00:00:00Z`)) / 86_400_000);

/** Mais `years` anos; 29/02 cai em 01/03, como na API. */
export function addYears(day: string, years: number): string {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  return new Date(Date.UTC(y + years, m - 1, d)).toISOString().slice(0, 10);
}
