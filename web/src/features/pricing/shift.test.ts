import { describe, expect, it } from 'vitest';
import { bandLabel, countDeliveries, exampleCounts, shiftTotals } from './shift';

const PRICING = {
  shift_hours: 6,
  arrival_cents: 8000,
  bands: [
    { max_km: 4, cents: 500 },
    { max_km: 7, cents: 700 },
    { max_km: 10, cents: 900 },
  ],
  app_fee_cents: 990,
  pix_fee_cents: 185,
  insurance_fee_cents: 300,
};

describe('conta do turno', () => {
  it('dá os números do protótipo: R$ 138,00 para o motoboy e R$ 152,75 do restaurante', () => {
    expect(shiftTotals(PRICING, exampleCounts(PRICING.bands))).toEqual({
      perBand: [3500, 1400, 900],
      deliveries: 5800,
      courier: 13800,
      fees: 1475,
      restaurant: 15275,
    });
  });
  it('o exemplo acompanha as faixas que a equipe publicar', () => {
    const band = { max_km: 4, cents: 500 };
    expect([1, 3, 4].map((n) => countDeliveries(exampleCounts(Array(n).fill(band))))).toEqual([
      '7\u00a0entregas',
      '10\u00a0entregas',
      '10\u00a0entregas',
    ]);
    expect(countDeliveries([1])).toBe('1\u00a0entrega');
  });
  it('sem entrega nenhuma, fica só a chegada', () => {
    expect(shiftTotals(PRICING, []).courier).toBe(8000);
  });
  it('escreve as faixas sem quebrar entre número e km', () => {
    expect(PRICING.bands.map((_, i) => bandLabel(PRICING.bands, i))).toEqual([
      'Até 4\u00a0km',
      'Acima de 4 até 7\u00a0km',
      'Acima de 7 até 10\u00a0km',
    ]);
  });
});
