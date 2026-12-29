import type { Metadata } from 'next';
import { pricingForPage } from '@/features/pricing/shift';
import { ShiftTicketSection } from '@/features/pricing/shift-ticket';
import { InterestForm } from '@/features/restaurants/interest-form';
import { buttonClass } from '@/ui/button';
import { SiteFooter, SiteHeader } from '@/ui/header';

export const metadata: Metadata = {
  title: { absolute: 'Freela Delivery para restaurantes' },
  description: 'Motoboy por turno para o seu delivery. Deixe seu contato.',
  openGraph: { title: 'Freela Delivery para restaurantes', locale: 'pt_BR', type: 'website' },
};
export const dynamic = 'force-dynamic';

export default async function RestaurantsPage() {
  const pricing = await pricingForPage();
  return (
    <>
      <div data-surface="brand" className="bg-brand">
        <SiteHeader other={{ href: '/', label: 'Sou motoboy' }} />
        <div className="wrap grid gap-14 pt-6 pb-16 lg:grid-cols-[minmax(0,34rem)_27rem] lg:justify-between lg:pt-10 lg:pb-24">
          <div>
            <h1 className="type-display">Motoboy por turno para o seu delivery</h1>
            <p className="type-lead mt-5 mb-8 max-w-[30rem]">
              Você paga a chegada, cada entrega e as taxas de cada motoboy que cumpriu o turno.
            </p>
            <a href="#contato" className={buttonClass('primary', 'normal', 'w-full sm:w-auto')}>
              Deixar meu contato
            </a>
          </div>
          <ShiftTicketSection initial={pricing} audience="restaurant" title="Quanto custa um turno" />
        </div>
      </div>
      <main id="contato" className="wrap grid scroll-mt-4 gap-10 py-16 lg:grid-cols-[20rem_minmax(0,42rem)] lg:justify-between lg:py-24">
        <div>
          <h2 className="type-heading">Deixe seu contato</h2>
          <p className="mt-3">A equipe fala com você quando houver motoboy na sua cidade. Nada é cobrado agora.</p>
        </div>
        <InterestForm />
      </main>
      <SiteFooter />
    </>
  );
}
