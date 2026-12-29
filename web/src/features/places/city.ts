import { z } from 'zod';
import { api } from '@/lib/api';

export const citySchema = z.object({ id: z.number(), name: z.string(), state: z.string() });
export type City = z.infer<typeof citySchema>;

export const cityLabel = ({ name, state }: City): string => `${name}, ${state}`;

export const searchCities = async (q: string, signal?: AbortSignal): Promise<City[]> =>
  (await api(`/v1/cities?limit=8&q=${encodeURIComponent(q)}`, z.object({ cities: z.array(citySchema) }), { signal })).cities;

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** A pessoa digitou e saiu sem escolher: se só uma cidade tem esse nome (com ou sem o estado), é ela. */
export function onlyMatch(text: string, cities: City[]): City | null {
  const typed = plain(text).replace(/\s*,\s*/, ' ');
  const same = cities.filter((city) => plain(city.name) === typed || plain(`${city.name} ${city.state}`) === typed);
  return same.length === 1 ? (same[0] ?? null) : null;
}
