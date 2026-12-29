'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { City } from '@/features/places/city';

/** Os filtros ficam no endereço, para mandar a um colega. A busca não: pode ter CPF ou telefone. */
export function useFilters<K extends string>(keys: readonly K[]) {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const values = Object.fromEntries(keys.map((key) => [key, params.get(key)])) as Record<K, string | null>;
  const page = Math.max(1, Number.parseInt(params.get('pagina') ?? '1', 10) || 1);
  const set = (changes: Partial<Record<K | 'pagina', string | null>>) => {
    const next = new URLSearchParams(params);
    next.delete('pagina');
    for (const [key, value] of Object.entries(changes) as [string, string | null][]) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(next.size > 0 ? `${path}?${next}` : path, { scroll: false });
  };
  return { values, page, set, active: keys.some((key) => values[key] !== null) };
}

/** "3550308-SP-São Paulo": o nome vai junto para o campo abrir preenchido sem outra consulta. */
export const cityParam = (city: City | null): string | null => city && `${city.id}-${city.state}-${city.name}`;
export function cityOfParam(value: string | null): City | null {
  const [, id, state, name] = /^(\d+)-([A-Z]{2})-(.+)$/.exec(value ?? '') ?? [];
  return id && state && name ? { id: Number(id), state, name } : null;
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** Monta a consulta da API sem os vazios. */
export function toQuery(values: Record<string, string | number | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== null && value !== undefined && value !== '') query.set(key, String(value));
  return query.toString();
}
