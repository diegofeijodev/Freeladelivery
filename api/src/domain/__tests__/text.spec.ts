import { addDays, addYears, brDay, fullYears } from '../dates';
import { searchable, tidy } from '../text';

describe('texto e datas de apoio', () => {
  it('busca ignora acento, maiúscula e pontuação', () => {
    expect(searchable("  São José  d'Oeste ")).toBe('sao jose d oeste');
    expect(searchable('Açaí & Cia.')).toBe('acai cia');
    expect(tidy('  Ana   Maria ')).toBe('Ana Maria');
  });
  it('29/02 completa ano em 01/03 nos anos comuns, igual à conta de idade', () => {
    expect(addYears('2004-02-29', 21)).toBe('2025-03-01');
    expect(fullYears('2004-02-29', '2025-02-28')).toBe(20);
    expect(fullYears('2004-02-29', '2025-03-01')).toBe(21);
    expect(addYears('2004-02-29', 24)).toBe('2028-02-29');
  });
  it('soma dias virando o ano e escreve no formato brasileiro', () => {
    expect(addDays('2026-12-28', 30)).toBe('2027-01-27');
    expect(brDay('2027-01-27')).toBe('27/01/2027');
  });
});
