import { toCsv } from '../csv';
import { fullYears, isRealDay, todaySp } from '../dates';
import { sniffFileType } from '../file-type';

describe('datas', () => {
  it('hoje é o dia de Brasília, não o de Londres', () => {
    expect(todaySp(new Date('2026-12-29T01:30:00Z'))).toBe('2026-12-28');
    expect(todaySp(new Date('2026-12-29T03:00:00Z'))).toBe('2026-12-29');
  });
  it('recusa dia que não existe', () => {
    expect(isRealDay('2026-02-28')).toBe(true);
    expect(isRealDay('2026-02-30')).toBe(false);
    expect(isRealDay('28/02/2026')).toBe(false);
  });
  it('conta anos completos', () => {
    expect(fullYears('2005-12-28', '2026-12-28')).toBe(21);
    expect(fullYears('2005-12-29', '2026-12-28')).toBe(20);
    expect(fullYears('2008-02-29', '2026-02-28')).toBe(17);
    expect(fullYears('2008-02-29', '2026-03-01')).toBe(18);
  });
});

describe('tipo do arquivo pelos bytes', () => {
  const pad = (head: number[] | string) => Buffer.concat([Buffer.from(head as never), Buffer.alloc(16)]);
  it('reconhece os aceitos', () => {
    expect(sniffFileType(pad([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffFileType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffFileType(pad('RIFF\0\0\0\0WEBP'))).toBe('image/webp');
    expect(sniffFileType(pad('%PDF-1.7'))).toBe('application/pdf');
  });
  it('recusa o resto, inclusive página disfarçada e arquivo vazio', () => {
    expect(sniffFileType(pad('<html><script>'))).toBeNull();
    expect(sniffFileType(pad('<svg xmlns='))).toBeNull();
    expect(sniffFileType(Buffer.alloc(0))).toBeNull();
  });
});

describe('planilha', () => {
  it('abre no Excel em português', () => {
    expect(toCsv(['nome', 'ok'], [['Zé; "o" motoboy', true]])).toBe('\uFEFFnome;ok\r\n"Zé; ""o"" motoboy";Sim\r\n');
  });
  it('desarma fórmula vinda do cadastro', () => {
    expect(toCsv(['n'], [['=HYPERLINK("http://x")']])).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(toCsv(['n'], [['+5511'], ['@a'], ['-1']])).toBe("\uFEFFn\r\n'+5511\r\n'@a\r\n'-1\r\n");
  });
  it('vazio e número', () => expect(toCsv(['a', 'b'], [[null, 7.5]])).toBe('\uFEFFa;b\r\n;7,5\r\n'));
});
