const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Centavos para "R$ 138,00". */
export const brl = (cents: number): string => BRL.format(cents / 100);

/** Em título e frase corrida, centavo zerado não aparece: "R$ 80". */
export const brlShort = (cents: number): string => brl(cents).replace(/,00$/, '');

/** "1.234,56" ou "80" para centavos. Texto que não é dinheiro devolve null. */
export function parseBrl(value: string): number | null {
  const clean = value.replace(/[R$\s\u00a0]/g, '');
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(clean)) return null;
  const [reais = '0', cents = ''] = clean.replace(/\./g, '').split(',');
  return Number(reais) * 100 + Number(cents.padEnd(2, '0'));
}
