import { describe, expect, it } from 'vitest';
import { fullYears, isEmail, isMobile, isPhone, isPlate, isValidCnpj, isValidCpf } from './checks';

describe('conferências no navegador', () => {
  it('CPF e CNPJ, inclusive o CNPJ novo com letras', () => {
    expect(['529.982.247-25', '11144477735'].every(isValidCpf)).toBe(true);
    expect(['529.982.247-26', '111.111.111-11', '123'].some(isValidCpf)).toBe(false);
    expect(['49.745.133/0001-86', '12.ABC.345/01DE-35'].every(isValidCnpj)).toBe(true);
    expect(['49.745.133/0001-87', '00.000.000/0000-00', ''].some(isValidCnpj)).toBe(false);
  });
  it('telefone com e sem +55, celular e fixo, e o DDD 55', () => {
    expect(['(11) 98765-4321', '+55 11 98765-4321', '55 98765-4321'].every(isMobile)).toBe(true);
    expect(isMobile('(11) 4521-1234')).toBe(false);
    expect(isPhone('(11) 4521-1234')).toBe(true);
    expect(isPhone('4521-1234')).toBe(false);
  });
  it('placa, e-mail e anos completos', () => {
    expect(['ABC1D23', 'abc-1234'].every(isPlate)).toBe(true);
    expect(isPlate('AB12345')).toBe(false);
    expect(isEmail('nome@exemplo.com')).toBe(true);
    expect(isEmail('nome@exemplo')).toBe(false);
    expect(fullYears('2005-12-30', '2026-12-29')).toBe(20);
    expect(fullYears('2005-12-29', '2026-12-29')).toBe(21);
  });
});
