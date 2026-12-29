import { isValidCnpj, normalizeCnpj } from '../cnpj';
import { isValidCpf, maskCpf } from '../cpf';
import { normalizeMobile, normalizePhone } from '../phone';
import { normalizePixKey } from '../pix';
import { normalizePlate } from '../plate';

describe('CPF', () => {
  it.each(['529.982.247-25', '52998224725'])('aceita %s', (cpf) => expect(isValidCpf(cpf)).toBe(true));
  it.each(['529.982.247-24', '111.111.111-11', '5299822472', '', 'abc'])('recusa "%s"', (cpf) => expect(isValidCpf(cpf)).toBe(false));
  it('mascara as pontas', () => expect(maskCpf('52998224725')).toBe('***.982.247-**'));
});

describe('CNPJ', () => {
  it('aceita o numérico com e sem pontuação', () => {
    expect(isValidCnpj('49.745.133/0001-86')).toBe(true);
    expect(isValidCnpj('49745133000186')).toBe(true);
  });
  // Exemplo publicado pela Receita Federal para o formato novo.
  it('aceita o alfanumérico', () => expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true));
  it.each(['49.745.133/0001-87', '00000000000000', '12ABC34501DE36', ''])('recusa "%s"', (c) => expect(isValidCnpj(c)).toBe(false));
  it('normaliza', () => expect(normalizeCnpj('12.abc.345/01de-35')).toBe('12ABC34501DE35'));
});

describe('telefone', () => {
  it.each(['(11) 98765-4321', '11987654321', '+55 11 98765-4321', '5511987654321', '011 98765 4321'])('celular %s', (v) =>
    expect(normalizeMobile(v)).toBe('5511987654321'),
  );
  // DDD 55 (Santa Maria, RS) não pode ser confundido com o código do país.
  it('DDD 55', () => expect(normalizeMobile('(55) 99123-4567')).toBe('5555991234567'));
  it.each(['1187654321', '(10) 98765-4321', '(11) 88765-4321', '987654321', ''])('não é celular: "%s"', (v) =>
    expect(normalizeMobile(v)).toBeNull(),
  );
  it('fixo só vale no telefone comum', () => {
    expect(normalizePhone('(11) 4521-1234')).toBe('551145211234');
    expect(normalizeMobile('(11) 4521-1234')).toBeNull();
    expect(normalizePhone('(11) 98765-4321')).toBe('5511987654321');
    expect(normalizePhone('(11) 1521-1234')).toBeNull();
  });
});

describe('placa', () => {
  it.each([
    ['abc-1234', 'ABC1234'],
    ['ABC1D23', 'ABC1D23'],
    [' brA2e19 ', 'BRA2E19'],
  ])('%s', (input, plate) => expect(normalizePlate(input)).toBe(plate));
  it.each(['AB12345', 'ABCD123', 'ABC12D3', ''])('recusa "%s"', (v) => expect(normalizePlate(v)).toBeNull());
});

describe('chave Pix', () => {
  it('normaliza cada tipo', () => {
    expect(normalizePixKey('cpf', '529.982.247-25')).toBe('52998224725');
    expect(normalizePixKey('phone', '(11) 98765-4321')).toBe('+5511987654321');
    expect(normalizePixKey('email', ' Joao@Email.com ')).toBe('joao@email.com');
    expect(normalizePixKey('random', '123E4567-E89B-12D3-A456-426614174000')).toBe('123e4567-e89b-12d3-a456-426614174000');
  });
  it('recusa a chave que não é do tipo escolhido', () => {
    expect(normalizePixKey('cpf', '11987654321')).toBeNull();
    expect(normalizePixKey('phone', '52998224725')).toBeNull();
    expect(normalizePixKey('email', 'joao@')).toBeNull();
    const started = performance.now();
    expect(normalizePixKey('email', `a@${'.'.repeat(65_000)}@`)).toBeNull();
    expect(performance.now() - started).toBeLessThan(100);
    expect(normalizePixKey('random', 'minha chave')).toBeNull();
  });
});
