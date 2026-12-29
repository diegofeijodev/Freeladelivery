import { deliveryCents, Pricing, pricingProblem, shiftReceipt } from '../pricing';

/** Valores de `motoboy-pricing.ts` do protótipo. */
const PRICING: Pricing = {
  shiftHours: 6,
  arrivalCents: 8000,
  bands: [
    { maxKm: 4, cents: 500 },
    { maxKm: 7, cents: 700 },
    { maxKm: 10, cents: 900 },
  ],
  appFeeCents: 990,
  pixFeeCents: 185,
  insuranceFeeCents: 300,
};

describe('valores do turno', () => {
  it('exemplo do protótipo: 7, 2 e 1 entregas dão R$ 138,00 e R$ 152,75', () => {
    expect(shiftReceipt(PRICING, [7, 2, 1])).toEqual({
      arrivalCents: 8000,
      deliveryCents: [3500, 1400, 900],
      courierCents: 13800,
      feesCents: 1475,
      restaurantCents: 15275,
    });
  });
  it('turno sem entrega ainda paga a chegada', () => expect(shiftReceipt(PRICING, []).courierCents).toBe(8000));
  it.each([
    [0.5, 500],
    [4, 500],
    [4.1, 700],
    [7, 700],
    [10, 900],
    [10.1, null],
  ])('entrega de %s km', (km, cents) => expect(deliveryCents(PRICING, km)).toBe(cents));
  it('recusa faixas fora de ordem ou vazias', () => {
    expect(pricingProblem(PRICING)).toBeNull();
    expect(pricingProblem({ bands: [] })).not.toBeNull();
    expect(
      pricingProblem({
        bands: [
          { maxKm: 7, cents: 1 },
          { maxKm: 4, cents: 1 },
        ],
      }),
    ).not.toBeNull();
  });
  it.each([0, 4.5, 51])('recusa faixa de %s km: a etapa de horários só aceita inteiro de 1 a 50', (maxKm) => {
    expect(pricingProblem({ bands: [{ maxKm, cents: 1 }] })).toBe('Use um número inteiro de 1 a 50 km.');
  });
});
