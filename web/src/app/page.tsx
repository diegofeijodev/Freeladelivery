import type { Metadata } from 'next';
import Image from 'next/image';
import courier from '@/brand/motoboy.jpg';
import { StartAgain, StartForm } from '@/features/account/start-form';
import { pricingForPage, type Pricing } from '@/features/pricing/shift';
import { ShiftCalculator } from '@/features/pricing/shift-calculator';
import { ShiftExample } from '@/features/pricing/shift-example';
import { brlShort } from '@/lib/money';
import { ButtonLink } from '@/ui/button';
import { PREVIEW } from '@/lib/site';
import { SiteFooter } from '@/ui/footer';
import { SiteHeader } from '@/ui/header';
import { CaretDownIcon } from '@/ui/icons';

export const metadata: Metadata = {
  title: { absolute: 'Freela Delivery: trabalhe de motoboy por turno' },
  description: 'Cadastre-se para trabalhar em restaurante da sua cidade. Dá para fazer tudo pelo celular.',
  alternates: { canonical: '/' },
  openGraph: { ...PREVIEW, title: 'Freela Delivery: trabalhe de motoboy por turno', url: '/' },
};
export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '#quanto-ganho', label: 'Quanto ganho' },
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#duvidas', label: 'Dúvidas' },
  { href: '/restaurantes', label: 'Para restaurantes' },
];

const STEPS = [
  { title: 'Crie sua conta', text: 'Só pede nome, CPF, WhatsApp, e-mail e CEP.' },
  {
    title: 'Complete o cadastro',
    text: 'Função, endereço, horários, Pix e documentos. Cada etapa fica salva, e dá para continuar depois.',
  },
  { title: 'A equipe confere os documentos', text: 'Se algo precisar de acerto, você vê o que é e corrige pelo celular.' },
  {
    title: 'Espere a vaga na sua cidade',
    text: 'Só vê vaga quem tem o cadastro aprovado. A equipe chama pelo WhatsApp quem pediu para receber avisos.',
  },
];

const QUESTIONS = [
  {
    q: 'Já tem vaga aberta?',
    a: 'Ainda não. Estamos cadastrando motoboys em cada cidade. Quando abrir vaga na sua, a equipe chama quem foi aprovado e pediu para receber avisos.',
  },
  {
    q: 'Quando eu recebo?',
    a: 'No fim do turno, na hora. O aplicativo do Freela Delivery paga a chegada por Pix. O restaurante paga as entregas direto a você.',
  },
  {
    q: 'Vocês descontam taxa do meu valor?',
    a: 'Não. Quem paga as taxas é o restaurante. Gasolina e manutenção da moto são por sua conta.',
  },
  {
    q: 'Posso usar moto alugada ou emprestada?',
    a: 'Pode se cadastrar com ela. Peça a autorização do dono, porque a multa por irregularidade da moto vai para ele.',
  },
  {
    q: 'Quem vê os meus documentos?',
    a: 'Só a equipe do Freela Delivery, para conferir o cadastro. Fica registrado quem abriu. Se você excluir o cadastro, os arquivos são apagados.',
  },
  { q: 'E se eu for ajudante, caixa ou da expedição?', a: 'O cadastro é o mesmo, sem a parte da moto. A idade mínima é 18 anos.' },
];

export default async function HomePage() {
  const pricing = await pricingForPage();
  return (
    <>
      <SiteHeader links={LINKS} />
      <main>
        <section data-surface="brand" className="relative bg-brand">
          <Hero pricing={pricing} />
        </section>
        {pricing && <ShiftExample pricing={pricing} calculator="#quanto-ganho" />}

        <section id="quanto-ganho" aria-labelledby="titulo-conta" className="-scroll-mt-4 bg-cream">
          <div className="wrap grid gap-8 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-center lg:gap-16 lg:py-20">
            <div>
              <h2 id="titulo-conta" className="type-title">
                Faça a conta do seu turno
              </h2>
              <p className="type-lead mt-4 max-w-[30rem]">
                Mude o número de entregas e veja o total. A taxa de cada uma depende dos km até o cliente.
              </p>
              <p className="mt-4 max-w-[30rem] text-pretty text-ink-2">
                É uma simulação. O valor final depende das entregas feitas no turno.
              </p>
            </div>
            <ShiftCalculator initial={pricing} audience="courier" />
          </div>
        </section>

        <section aria-labelledby="como-funciona" className="wrap py-16 lg:py-24">
          <h2 id="como-funciona" className="type-title">
            Como funciona
          </h2>
          <ol className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-4 lg:gap-10">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="flex gap-4 lg:flex-col lg:gap-2">
                <span aria-hidden className="type-heading w-7 shrink-0 tabular-nums">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="max-w-[28rem] text-ink-2">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="restaurante" className="bg-fill">
          <div className="wrap flex flex-col gap-6 py-12 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 id="restaurante" className="type-title">
                Tem restaurante?
              </h2>
              <p className="mt-2 max-w-[34rem] text-pretty">
                Deixe seu contato para receber motoboys por turno quando abrirmos na sua cidade.
              </p>
            </div>
            <ButtonLink href="/restaurantes" tone="secondary" className="shrink-0">
              Quero motoboy no restaurante
            </ButtonLink>
          </div>
        </section>

        <section aria-labelledby="duvidas" className="wrap grid gap-x-16 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,40rem)] lg:py-24">
          <h2 id="duvidas" className="type-title">
            Dúvidas
          </h2>
          <div className="mt-4 mb-10 divide-y divide-line lg:-mt-2">
            {QUESTIONS.map(({ q, a }) => (
              <details key={q} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <CaretDownIcon
                    size={20}
                    weight="bold"
                    className="shrink-0 transition-transform duration-(--time-swap) group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden
                  />
                </summary>
                <p className="pr-9 pb-5">{a}</p>
              </details>
            ))}
          </div>
          <div className="lg:col-start-2">
            <StartAgain />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/** Texto e campo à esquerda, foto até a borda da tela à direita. No celular, a foto vem em cima, baixa o bastante para o campo caber na primeira tela. */
function Hero({ pricing }: { pricing: Pricing | null }) {
  return (
    <>
      <div className="relative h-[clamp(11rem,32svh,16rem)] overflow-hidden bg-ink sm:h-80 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[49%]">
        <Image
          src={courier}
          alt="Motoboy de capacete e colete do Freela Delivery pega um pedido na porta de um restaurante, ao lado da moto"
          fill
          priority
          quality={85}
          sizes="(min-width: 1024px) 62vw, 100vw"
          className="object-cover object-[50%_0%] lg:object-[62%_0%]"
        />
        <span className="absolute top-3 left-3 rounded-sm bg-ink px-3 py-1.5 text-small font-semibold text-paper lg:top-4 lg:left-4">
          Imagem ilustrativa
        </span>
      </div>
      <div className="wrap">
        <div className="flex flex-col justify-center pt-7 pb-9 lg:min-h-[37.5rem] lg:w-1/2 lg:py-12 lg:pr-10">
          <h1 className="type-display">
            {pricing ? (
              <>
                {brlShort(pricing.arrival_cents)} de chegada
                <br />+ taxa de entrega por{'\u00a0'}km
              </>
            ) : (
              'Trabalhe de motoboy por turno, em restaurante da sua cidade'
            )}
          </h1>
          <p className="type-lead mt-4 mb-6 max-w-[31rem] lg:mt-5 lg:mb-7">
            {pricing
              ? `Trabalhe de motoboy em restaurante da sua cidade, em turnos de ${pricing.shift_hours} horas. Quem paga as taxas é o restaurante.`
              : 'Você se cadastra de graça, pelo celular. Quem paga as taxas é o restaurante.'}
          </p>
          <StartForm />
        </div>
      </div>
    </>
  );
}
