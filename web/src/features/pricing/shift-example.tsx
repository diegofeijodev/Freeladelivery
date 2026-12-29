import { brlShort } from '@/lib/money';
import { buttonClass } from '@/ui/button';
import { countDeliveries, exampleCounts, shiftTotals, type Pricing } from './shift';

const SIGN = 'type-heading text-ink-2';

/** Faixa preta logo abaixo da capa: as duas parcelas, a soma e o caminho para a pessoa fazer a dela. */
export function ShiftExample({ pricing, calculator }: { pricing: Pricing; calculator: string }) {
  const counts = exampleCounts(pricing.bands);
  const totals = shiftTotals(pricing, counts);
  return (
    <section aria-label="Exemplo de um turno" data-surface="ink" className="bg-ink text-paper">
      <div className="wrap flex flex-wrap items-center gap-x-4 gap-y-5 py-7 lg:gap-x-7">
        <p>
          <strong className="type-title block">{brlShort(pricing.arrival_cents)}</strong>
          <span className="text-ink-2">de chegada</span>
        </p>
        <span aria-hidden className={SIGN}>
          +
        </span>
        <p>
          <strong className="type-title block">{brlShort(totals.deliveries)}</strong>
          <span className="text-ink-2">taxa de {countDeliveries(counts)}</span>
        </p>
        <span aria-hidden className={`${SIGN} max-sm:hidden`}>
          =
        </span>
        <p className="max-sm:w-full">
          <strong className="type-display block text-brand">{brlShort(totals.courier)}</strong>
          <span>você recebe neste exemplo</span>
        </p>
        <a href={calculator} className={buttonClass('onInk', 'normal', 'lg:ml-auto')}>
          Calcular meu turno
        </a>
      </div>
    </section>
  );
}
