'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { brl } from '@/lib/money';
import { Button } from '@/ui/button';
import { Stepper } from '@/ui/choice';
import { bandLabel, countDeliveries, exampleCounts, fetchPricing, shiftTotals, type Pricing, type PricingValues } from './shift';

export const ShiftCard = ({ children }: { children: ReactNode }) => (
  <div className="w-full max-w-[520px] rounded-card bg-paper p-5 text-ink sm:p-7">{children}</div>
);

export const ShiftRow = ({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) => (
  <div className={strong ? 'flex items-baseline justify-between gap-4 font-semibold' : 'flex items-baseline justify-between gap-4'}>
    <span>{label}</span>
    <span className="shrink-0 tabular-nums">{value}</span>
  </div>
);
export const ShiftLine = () => <hr className="my-4 border-0 border-t border-line" />;

/** O fim da conta. O valor em amarelo sobre preto só existe aqui e na faixa da página inicial. */
export const ShiftTotal = ({ label, cents }: { label: ReactNode; cents: number }) => (
  <div data-surface="ink" className="mt-5 flex flex-wrap items-center justify-between gap-x-4 rounded-md bg-ink px-5 py-4 text-paper">
    <span>{label}</span>
    <span className="type-number text-brand">{brl(cents)}</span>
  </div>
);

/** Quem paga cada parte, e quando (RN-267). */
const WHO_PAYS = {
  courier: 'No fim do turno, você recebe na hora: a chegada pelo aplicativo e as entregas direto do restaurante.',
  restaurant: 'Você paga a chegada e as taxas pelo aplicativo. As entregas você paga direto ao motoboy, no fim do turno.',
};

interface Props {
  pricing: PricingValues;
  audience: 'courier' | 'restaurant';
}

/** A conta do turno, com a quantidade de entregas que a pessoa escolher. */
function Calculator({ pricing, audience }: Props) {
  const [counts, setCounts] = useState(() => exampleCounts(pricing.bands));
  const totals = shiftTotals(pricing, counts);
  const total = audience === 'courier' ? totals.courier : totals.restaurant;
  const label =
    audience === 'courier' ? `Você recebe com ${countDeliveries(counts)}` : `Você paga por 1 motoboy com ${countDeliveries(counts)}`;

  // O leitor de tela ouve o total só depois que a pessoa para de tocar.
  const [announced, setAnnounced] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched) return;
    const timer = setTimeout(() => setAnnounced(`${label}: ${brl(total)}`), 500);
    return () => clearTimeout(timer);
  }, [touched, label, total]);

  return (
    <ShiftCard>
      <ShiftRow strong label={`Chegada, turno de ${pricing.shift_hours} horas`} value={brl(pricing.arrival_cents)} />
      <ul>
        {pricing.bands.map((band, i) => (
          <li
            key={band.max_km}
            className="mt-4 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-t border-line pt-4 sm:grid-cols-[1fr_auto_5.5rem]"
          >
            <div className="max-sm:col-span-2">
              <p className="font-semibold">{bandLabel(pricing.bands, i)}</p>
              <p className="text-small text-ink-2">{brl(band.cents)} cada</p>
            </div>
            <div>
              <Stepper
                label={`Entregas ${bandLabel(pricing.bands, i).toLowerCase()}`}
                value={counts[i] ?? 0}
                onChange={(next) => {
                  setTouched(true);
                  setCounts((all) => all.map((count, at) => (at === i ? next : count)));
                }}
              />
            </div>
            <span className="text-right font-semibold tabular-nums">{brl(totals.perBand[i] ?? 0)}</span>
          </li>
        ))}
      </ul>
      {audience === 'restaurant' && (
        <>
          <ShiftLine />
          <ShiftRow strong label="Motoboy recebe" value={brl(totals.courier)} />
          <div className="mt-2 flex flex-col gap-1 text-ink-2">
            <ShiftRow label="Taxa do aplicativo" value={brl(pricing.app_fee_cents)} />
            <ShiftRow label="Taxa do Pix" value={brl(pricing.pix_fee_cents)} />
            {pricing.insurance_fee_cents > 0 && <ShiftRow label="Taxa do seguro" value={brl(pricing.insurance_fee_cents)} />}
          </div>
        </>
      )}
      <ShiftTotal label={label} cents={total} />
      <p className="mt-4 text-pretty">{WHO_PAYS[audience]}</p>
      <span aria-live="polite" className="sr-only">
        {announced}
      </span>
    </ShiftCard>
  );
}

/** Usa o valor que veio com a página. Se a API não respondeu na hora, tenta de novo daqui. */
export function ShiftCalculator({ initial, audience }: { initial: Pricing | null; audience: Props['audience'] }) {
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['pricing'],
    queryFn: fetchPricing,
    enabled: !initial,
    staleTime: Infinity,
    networkMode: 'always',
  });
  const pricing = initial ?? data;
  if (pricing) return <Calculator key={pricing.version} pricing={pricing} audience={audience} />;
  return (
    <ShiftCard>
      <div className="flex min-h-60 flex-col items-start justify-center gap-4">
        <p>{isError ? 'Os valores não abriram agora.' : 'Abrindo os valores'}</p>
        {isError && (
          <Button tone="secondary" size="compact" busy={isFetching} busyLabel="Abrindo" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        )}
      </div>
    </ShiftCard>
  );
}
