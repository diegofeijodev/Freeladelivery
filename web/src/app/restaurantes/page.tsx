import type { Metadata } from 'next';
import { pricingForPage } from '@/features/pricing/shift';
import { ShiftCalculator } from '@/features/pricing/shift-calculator';
import { InterestForm } from '@/features/restaurants/interest-form';
import { PREVIEW } from '@/lib/site';
import { buttonClass } from '@/ui/button';
import { SiteFooter } from '@/ui/footer';
import { SiteHeader } from '@/ui/header';

export const metadata: Metadata = {
  title: { absolute: 'Freela Delivery para restaurantes' },
  description: 'Motoboy por turno para o seu delivery. Deixe seu contato.',
  alternates: { canonical: '/restaurantes' },
  openGraph: { ...PREVIEW, title: 'Freela Delivery para restaurantes', url: '/restaurantes' },
};
export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '#custo', label: 'Quanto custa', menuOnly: true },
  { href: '/', label: 'Sou motoboy' },
];

export default async function RestaurantsPage() {
  const pricing = await pricingForPage();
  return (
    <>
      <SiteHeader links={LINKS} action={{ href: '#contato', label: 'Deixar contato' }} />
      <main>
        <div data-surface="brand" className="bg-brand">
          <div className="wrap grid gap-14 pt-8 pb-16 lg:grid-cols-[minmax(0,32rem)_minmax(0,32.5rem)] lg:justify-between lg:pt-10 lg:pb-24">
            <div>
              <h1 className="type-display">Motoboy por turno para o seu delivery</h1>
              <p className="type-lead mt-5 mb-8 max-w-[30rem]">
                Você paga a chegada, cada entrega e as taxas de cada motoboy que cumpriu o turno.
              </p>
              <a href="#contato" className={buttonClass('primary', 'normal', 'w-full sm:w-auto')}>
                Deixar meu contato
              </a>
            </div>
            <section aria-labelledby="custo">
              <h2 id="custo" className="type-heading mb-4">
                Quanto custa um turno
              </h2>
              <ShiftCalculator initial={pricing} audience="restaurant" />
              <p className="mt-3 text-small text-ink-2">
                É uma simulação. O valor final depende de quantos motoboys e de quantas entregas houver no turno.
              </p>
            </section>
          </div>
        </div>
        <section
          id="contato"
          aria-labelledby="titulo-contato"
          className="wrap grid gap-10 py-16 lg:grid-cols-[20rem_minmax(0,42rem)] lg:justify-between lg:py-24"
        >
          <div>
            <h2 id="titulo-contato" className="type-heading">
              Deixe seu contato
            </h2>
            <p className="mt-3">A equipe fala com você quando houver motoboy na sua cidade. Nada é cobrado agora.</p>
          </div>
          <InterestForm />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
