import { z } from 'zod';
import { API_URL, api } from '@/lib/api';

export const pricingSchema = z.object({
  version: z.number(),
  published_at: z.string(),
  shift_hours: z.number(),
  arrival_cents: z.number(),
  bands: z.array(z.object({ max_km: z.number(), cents: z.number() })).min(1),
  app_fee_cents: z.number(),
  pix_fee_cents: z.number(),
  insurance_fee_cents: z.number(),
});
export type Pricing = z.infer<typeof pricingSchema>;
/** O que a conta usa. A tela de valores da equipe calcula com o que está digitado, ainda sem versão. */
export type PricingValues = Omit<Pricing, 'version' | 'published_at'>;

export const fetchPricing = () => api('/v1/pricing', pricingSchema);

/** No servidor, sem guardar: valor novo publicado pela equipe aparece na próxima visita. Sem resposta, a página abre sem o exemplo. */
export async function pricingForPage(): Promise<Pricing | null> {
  try {
    const response = await fetch(`${API_URL}/v1/pricing`, { cache: 'no-store', signal: AbortSignal.timeout(2500) });
    return response.ok ? pricingSchema.parse(await response.json()) : null;
  } catch {
    return null;
  }
}

/** Entregas do turno de exemplo, da faixa mais perto para a mais longe. Faixa a mais começa em zero. */
const EXAMPLE = [7, 2, 1];
export const exampleCounts = (bands: PricingValues['bands']): number[] => bands.map((_, i) => EXAMPLE[i] ?? 0);

/** "10 entregas", "1 entrega", sem quebrar a linha entre os dois. */
export const countDeliveries = (counts: readonly number[]): string => {
  const total = counts.reduce((a, b) => a + b, 0);
  return `${total}\u00a0${total === 1 ? 'entrega' : 'entregas'}`;
};

/** Motoboy recebe chegada mais entregas. O restaurante paga isso mais as taxas. */
export function shiftTotals(pricing: PricingValues, counts: readonly number[]) {
  const perBand = pricing.bands.map((band, i) => band.cents * (counts[i] ?? 0));
  const deliveries = perBand.reduce((a, b) => a + b, 0);
  const courier = pricing.arrival_cents + deliveries;
  const fees = pricing.app_fee_cents + pricing.pix_fee_cents + pricing.insurance_fee_cents;
  return { perBand, deliveries, courier, fees, restaurant: courier + fees };
}

const km = (value: number) => `${value}\u00a0km`;
/** "Até 4 km", "Acima de 4 até 7 km". */
export const bandLabel = (bands: Pricing['bands'], i: number): string => {
  const previous = bands[i - 1];
  const max = km(bands[i]?.max_km ?? 0);
  return previous ? `Acima de ${previous.max_km} até ${max}` : `Até ${max}`;
};
