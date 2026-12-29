'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { brl } from '@/lib/money';
import { Button } from '@/ui/button';
import { Stepper } from '@/ui/choice';
import { EXAMPLE, bandLabel, fetchPricing, shiftTotals, type Pricing, type PricingValues } from './shift';

/** O papel que sai da fenda, como na impressora do balcão. É o único elemento marcante do site. */
export function TicketPaper({ children, printed }: { children: ReactNode; printed?: string | number }) {
  return (
    <div className="w-full max-w-[432px]">
      <div className="h-2 rounded-xs bg-ink" />
      <div className="overflow-hidden px-4">
        <div key={printed} className="ticket-paper bg-paper px-5 pt-5 pb-7 text-ink not-first:mt-0 motion-safe:animate-print">
          {children}
        </div>
      </div>
    </div>
  );
}

export const TicketRow = ({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) => (
  <div className={strong ? 'flex items-baseline justify-between gap-4 font-semibold' : 'flex items-baseline justify-between gap-4'}>
    <span>{label}</span>
    <span className="shrink-0 tabular-nums">{value}</span>
  </div>
);
export const TicketCut = () => <hr className="my-4 border-0 border-t border-dashed border-line-field" />;

interface Props {
  pricing: PricingValues;
  audience: 'courier' | 'restaurant';
}

/** A conta do turno, com a quantidade de entregas que a pessoa escolher. */
export function ShiftTicket({ pricing, audience }: Props) {
  const [counts, setCounts] = useState(() => pricing.bands.map((_, i) => EXAMPLE[i] ?? 0));
  const totals = shiftTotals(pricing, counts);
  const deliveries = counts.reduce((a, b) => a + b, 0);
  const total = audience === 'courier' ? totals.courier : totals.restaurant;
  const label = audience === 'courier' ? 'Você recebe' : 'Você paga';

  // O leitor de tela ouve o total só depois que a pessoa para de tocar.
  const [announced, setAnnounced] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched) return;
    const timer = setTimeout(() => setAnnounced(`${label} ${brl(total)}`), 500);
    return () => clearTimeout(timer);
  }, [touched, label, total]);

  return (
    <div>
      <TicketPaper printed={touched ? total : undefined}>
        <TicketRow label={`Chegada, turno de ${pricing.shift_hours} horas`} value={brl(pricing.arrival_cents)} />
        <TicketCut />
        <ul className="flex flex-col gap-4">
          {pricing.bands.map((band, i) => (
            <li key={band.max_km}>
              <TicketRow
                label={bandLabel(pricing.bands, i)}
                value={<span className="text-small text-ink-2">{brl(band.cents)} cada</span>}
              />
              <div className="mt-1 flex items-center justify-between gap-4">
                <Stepper
                  label={`Entregas ${bandLabel(pricing.bands, i).toLowerCase()}`}
                  value={counts[i] ?? 0}
                  onChange={(next) => {
                    setTouched(true);
                    setCounts((all) => all.map((count, at) => (at === i ? next : count)));
                  }}
                />
                <span className="tabular-nums">{brl(totals.perBand[i] ?? 0)}</span>
              </div>
            </li>
          ))}
        </ul>
        <TicketCut />
        {audience === 'restaurant' && (
          <>
            <TicketRow strong label="Motoboy recebe" value={brl(totals.courier)} />
            <div className="mt-2 flex flex-col gap-1 text-ink-2">
              <TicketRow label="Taxa do aplicativo" value={brl(pricing.app_fee_cents)} />
              <TicketRow label="Taxa do Pix" value={brl(pricing.pix_fee_cents)} />
              {pricing.insurance_fee_cents > 0 && <TicketRow label="Taxa do seguro" value={brl(pricing.insurance_fee_cents)} />}
            </div>
            <TicketCut />
          </>
        )}
        <p>{label}</p>
        <p className="type-number">{brl(total)}</p>
        <p className="text-small text-ink-2">
          {audience === 'courier'
            ? `${deliveries} ${deliveries === 1 ? 'entrega' : 'entregas'} neste turno`
            : `1 motoboy e ${deliveries} ${deliveries === 1 ? 'entrega' : 'entregas'}`}
        </p>
      </TicketPaper>
      <span aria-live="polite" className="sr-only">
        {announced}
      </span>
      <p className="mt-3 max-w-[432px] px-4 text-small text-ink-2">
        {audience === 'courier'
          ? 'É um exemplo. O valor depende das entregas do turno. Quem paga as taxas é o restaurante.'
          : 'É um exemplo. O valor depende de quantos motoboys e de quantas entregas houver no turno.'}
      </p>
    </div>
  );
}

/** Usa o valor que veio com a página. Se a API não respondeu na hora, tenta de novo daqui. */
export function ShiftTicketSection({ initial, audience, title }: { initial: Pricing | null; audience: Props['audience']; title: string }) {
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['pricing'],
    queryFn: fetchPricing,
    initialData: initial ?? undefined,
    staleTime: Infinity,
    networkMode: 'always',
  });
  return (
    <section aria-label={title}>
      <h2 className="type-subheading mb-4">{title}</h2>
      {data ? (
        <ShiftTicket key={data.version} pricing={data} audience={audience} />
      ) : (
        <TicketPaper>
          <div className="flex min-h-60 flex-col items-start justify-center gap-4">
            <p>{isError ? 'Os valores não abriram agora.' : 'Abrindo os valores'}</p>
            {isError && (
              <Button tone="secondary" size="compact" busy={isFetching} busyLabel="Abrindo" onClick={() => void refetch()}>
                Tentar de novo
              </Button>
            )}
          </div>
        </TicketPaper>
      )}
    </section>
  );
}
