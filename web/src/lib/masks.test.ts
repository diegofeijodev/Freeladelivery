import { describe, expect, it } from 'vitest';
import { dateToIso, isoToDate, maskCep, maskCnpj, maskCpf, maskDate, maskPhone, maskPlate } from './masks';
import { brl, parseBrl } from './money';

describe('máscaras', () => {
  it('formatam enquanto a pessoa digita', () => {
    expect(maskCpf('5299')).toBe('529.9');
    expect(maskCpf('52998224725999')).toBe('529.982.247-25');
    expect(maskCep('13201002')).toBe('13201-002');
    expect(maskDate('2812')).toBe('28/12');
    expect(maskPhone('')).toBe('');
    expect(maskPhone('11')).toBe('(11');
  });
  it('apagar não trava no separador', () => {
    expect(maskCpf('529.')).toBe('529');
    expect(maskPhone('(11) ')).toBe('(11');
  });
  it('telefone colado com o código do país, e DDD 55', () => {
    expect(maskPhone('+55 11 98765-4321')).toBe('(11) 98765-4321');
    expect(maskPhone('011987654321')).toBe('(11) 98765-4321');
    expect(maskPhone('55991234567')).toBe('(55) 99123-4567');
    expect(maskPhone('1145211234')).toBe('(11) 4521-1234');
  });
  it('CNPJ com letras e placa', () => {
    expect(maskCnpj('12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(maskPlate('abc-1d23')).toBe('ABC1D23');
  });
  it('datas vão e voltam sem mudar de dia', () => {
    expect(dateToIso('28/12/2026')).toBe('2026-12-28');
    expect(isoToDate('2026-12-28')).toBe('28/12/2026');
    expect(isoToDate(null)).toBe('');
    expect(dateToIso('31/02/2026')).toBeNull();
    expect(dateToIso('28/12')).toBeNull();
  });
});

describe('dinheiro', () => {
  it('mostra e lê reais', () => {
    expect(brl(13800).replace(/\s/g, ' ')).toBe('R$ 138,00');
    expect(parseBrl('R$ 1.234,56')).toBe(123456);
    expect(parseBrl('80')).toBe(8000);
    expect(parseBrl('9,9')).toBe(990);
    expect(parseBrl('0,29')).toBe(29);
  });
  it('recusa o que não é valor', () => {
    for (const text of ['', 'abc', '1,234', '-5', '1.23']) expect(parseBrl(text)).toBeNull();
  });
});
