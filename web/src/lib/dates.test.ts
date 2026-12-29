import { describe, expect, it } from 'vitest';
import { addYears, clock, daysBetween, fullDay, recentDay, spDay } from './dates';

describe('datas no horário de Brasília', () => {
  it('23h de Brasília ainda é o mesmo dia, embora já seja o seguinte em UTC', () => {
    expect(spDay('2026-12-29T02:30:00Z')).toBe('2026-12-28');
    expect(fullDay('2026-12-29T02:30:00Z')).toBe('28/12/2026');
    expect(clock('2026-12-29T02:30:00Z')).toBe('23h30');
    expect(clock('2026-12-29T03:05:00Z')).toBe('00h05');
  });
  it('dia recente em palavra, e com ano quando é de outro', () => {
    expect(recentDay('2026-12-29T15:00:00Z', '2026-12-29')).toBe('hoje');
    expect(recentDay('2026-12-29T02:30:00Z', '2026-12-29')).toBe('ontem');
    expect(recentDay('2026-12-20T15:00:00Z', '2026-12-29')).toBe('20/12');
    expect(recentDay('2025-12-20T15:00:00Z', '2026-12-29')).toBe('20/12/2025');
  });
  it('conta dias e soma anos', () => {
    expect(daysBetween('2026-12-22T22:00:00Z', '2026-12-28T10:00:00Z')).toBe(6);
    expect(addYears('2024-02-29', 2)).toBe('2026-03-01');
  });
});
