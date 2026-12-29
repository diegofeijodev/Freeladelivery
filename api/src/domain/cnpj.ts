/**
 * CNPJ numérico ou alfanumérico (formato novo da Receita, em uso desde julho de 2026): 12 posições com letra ou número e
 * 2 dígitos verificadores. O valor de cada caractere é o código ASCII menos 48, então o cálculo antigo continua valendo.
 */
export const normalizeCnpj = (value: string): string => value.toUpperCase().replace(/[^0-9A-Z]/g, '');

function checkDigit(base: string): number {
  let weight = 2;
  let sum = 0;
  for (let i = base.length - 1; i >= 0; i--) {
    sum += (base.charCodeAt(i) - 48) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export function isValidCnpj(value: string): boolean {
  const cnpj = normalizeCnpj(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;
  const first = checkDigit(cnpj.slice(0, 12));
  return cnpj.slice(12) === `${first}${checkDigit(cnpj.slice(0, 12) + first)}`;
}
