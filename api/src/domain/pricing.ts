/** Valores em centavos, sempre inteiros. */
export interface DistanceBand {
  maxKm: number;
  cents: number;
}

export interface Pricing {
  shiftHours: number;
  arrivalCents: number;
  bands: DistanceBand[];
  appFeeCents: number;
  pixFeeCents: number;
  insuranceFeeCents: number;
}

export interface ShiftReceipt {
  arrivalCents: number;
  /** Uma posição por faixa, na mesma ordem de `bands`. */
  deliveryCents: number[];
  courierCents: number;
  feesCents: number;
  restaurantCents: number;
}

export const MAX_BAND_KM = 50;

/**
 * Faixas em ordem crescente de distância, em km inteiros: a etapa de horários oferece estes números como distância máxima.
 * Devolve o problema em português, ou null se está tudo certo.
 */
export function pricingProblem({ bands }: Pick<Pricing, 'bands'>): string | null {
  if (bands.length === 0) return 'Informe pelo menos uma faixa de distância.';
  const whole = bands.every(({ maxKm }) => Number.isInteger(maxKm) && maxKm >= 1 && maxKm <= MAX_BAND_KM);
  if (!whole) return `Use um número inteiro de 1 a ${MAX_BAND_KM} km.`;
  const growing = bands.every((band, i) => band.maxKm > (bands[i - 1]?.maxKm ?? 0));
  return growing ? null : 'Cada faixa precisa ir mais longe que a anterior.';
}

/** Valor de uma entrega pela distância de ida. null = fora da área. O limite pertence à faixa: 4,0 km ainda é "até 4 km". */
export const deliveryCents = ({ bands }: Pick<Pricing, 'bands'>, km: number): number | null =>
  bands.find((band) => km <= band.maxKm)?.cents ?? null;

/**
 * A comanda do turno: o motoboy recebe a chegada mais as entregas, e o restaurante paga isso mais as taxas. As taxas não
 * saem do valor do motoboy.
 */
export function shiftReceipt(pricing: Pricing, deliveriesPerBand: number[]): ShiftReceipt {
  const perBand = pricing.bands.map((band, i) => band.cents * (deliveriesPerBand[i] ?? 0));
  const courierCents = pricing.arrivalCents + perBand.reduce((sum, cents) => sum + cents, 0);
  const feesCents = pricing.appFeeCents + pricing.pixFeeCents + pricing.insuranceFeeCents;
  return { arrivalCents: pricing.arrivalCents, deliveryCents: perBand, courierCents, feesCents, restaurantCents: courierCents + feesCents };
}
