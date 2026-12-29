/** Conferências rápidas para avisar no campo antes de enviar. Quem decide é a API, que confere tudo de novo. */
import { digits } from './masks';

export function isValidCpf(value: string): boolean {
  const cpf = digits(value);
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
  const check = (size: number) => {
    const sum = [...cpf.slice(0, size)].reduce((total, digit, i) => total + Number(digit) * (size + 1 - i), 0);
    return ((sum * 10) % 11) % 10 === Number(cpf[size]);
  };
  return check(9) && check(10);
}

/** Vale para o CNPJ antigo e para o novo, com letras: cada caractere conta o código dele menos 48. */
export function isValidCnpj(value: string): boolean {
  const cnpj = value.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) return false;
  const check = (size: number) => {
    const sum = [...cnpj.slice(0, size)].reduce((total, char, i) => total + (char.charCodeAt(0) - 48) * (((size - 1 - i) % 8) + 2), 0);
    const rest = sum % 11;
    return (rest < 2 ? 0 : 11 - rest) === Number(cnpj[size]);
  };
  return check(12) && check(13);
}

const national = (value: string): string => {
  const numbers = digits(value).replace(/^0+/, '');
  return numbers.length > 11 && numbers.startsWith('55') ? numbers.slice(2) : numbers;
};
export const isMobile = (value: string): boolean => /^[1-9][1-9]9\d{8}$/.test(national(value));
export const isPhone = (value: string): boolean => isMobile(value) || /^[1-9][1-9][2-5]\d{7}$/.test(national(value));
export const isPlate = (value: string): boolean => /^[A-Z]{3}\d[A-Z\d]\d{2}$/.test(value.toUpperCase().replace(/[^0-9A-Z]/g, ''));
export const isEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

/** Anos completos entre dois dias "2026-12-29". */
export function fullYears(from: string, to: string): number {
  const years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  return to.slice(5) < from.slice(5) ? years - 1 : years;
}
