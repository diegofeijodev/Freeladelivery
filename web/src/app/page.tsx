import type { Metadata } from 'next';
import { StartAgain, StartForm } from '@/features/account/start-form';
import { pricingForPage } from '@/features/pricing/shift';
import { ShiftTicketSection } from '@/features/pricing/shift-ticket';
import { COURIER_REQUIREMENTS } from '@/features/registration/requirements';
import { brl } from '@/lib/money';
import { ButtonLink } from '@/ui/button';
import { PREVIEW } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/ui/header';
import { CaretDownIcon } from '@/ui/icons';

export const metadata: Metadata = {
  title: { absolute: 'Freela Delivery: trabalhe de motoboy por turno' },
  description: 'Cadastre-se para trabalhar em restaurante da sua cidade. Dá para fazer tudo pelo celular.',
  alternates: { canonical: '/' },
  openGraph: { ...PREVIEW, title: 'Freela Delivery: trabalhe de motoboy por turno', url: '/' },
};
export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '#valores', label: 'Valores', menuOnly: true },
  { href: '#requisitos', label: 'O que precisa' },
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#perguntas', label: 'Perguntas' },
  { href: '/restaurantes', label: 'Para restaurantes' },
];

const STEPS = [
  { title: 'Crie sua conta', text: 'Só pede nome, CPF, WhatsApp, e-mail e CEP.' },
  { title: 'Complete o cadastro', text: 'CNH, moto, horários, Pix e documentos. Cada etapa fica salva, e dá para continuar depois.' },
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
    q: 'Vocês descontam taxa do meu valor?',
    a: 'Não. Quem paga as taxas é o restaurante. Gasolina e manutenção da moto são por sua conta.',
  },
  {
    q: 'Ainda não tenho EAR ou o curso. Posso me cadastrar?',
    a: 'Pode. Você preenche e envia do mesmo jeito. O painel mostra o que falta e como resolver. A aprovação sai depois disso.',
  },
  {
    q: 'Posso usar moto alugada ou emprestada?',
    a: 'Pode se cadastrar com ela. Peça a autorização do dono, porque a multa por irregularidade da moto vai para ele.',
  },
  {
    q: 'Quem vê a foto da minha CNH?',
    a: 'Só a equipe do Freela Delivery, para conferir o cadastro. Fica registrado quem abriu. Se você excluir o cadastro, os arquivos são apagados.',
  },
  { q: 'E se eu for ajudante, caixa ou da expedição?', a: 'O cadastro é o mesmo, sem a parte de CNH e moto. A idade mínima é 18 anos.' },
];

/** Em título, centavo zerado não aparece: "R$ 80". */
const short = (cents: number) => brl(cents).replace(/,00$/, '');

export default async function HomePage() {
  const pricing = await pricingForPage();
  return (
    <>
      <SiteHeader links={LINKS} />
      <div data-surface="brand" className="bg-brand">
        <main className="wrap grid gap-14 pt-8 pb-16 lg:grid-cols-[minmax(0,34rem)_27rem] lg:justify-between lg:pt-10 lg:pb-24">
          <div>
            <h1 className="type-display">
              {pricing
                ? `${short(pricing.arrival_cents)} por turno de ${pricing.shift_hours} horas, mais cada entrega`
                : 'Trabalhe de motoboy por turno, em restaurante da sua cidade'}
            </h1>
            <p className="type-lead mt-5 mb-8 max-w-[30rem]">
              Trabalhe de motoboy em restaurante da sua cidade. O cadastro já está aberto e as vagas abrem depois, cidade por cidade.
            </p>
            <StartForm />
          </div>
          <div id="valores">
            <ShiftTicketSection initial={pricing} audience="courier" title="Faça a conta do seu turno" />
          </div>
        </main>
      </div>

      <div className="wrap grid gap-16 py-16 lg:grid-cols-2 lg:gap-24 lg:py-24">
        <section aria-labelledby="requisitos">
          <h2 id="requisitos" className="type-heading">
            O que você precisa ter
          </h2>
          <ul className="mt-6 flex flex-col gap-5">
            {COURIER_REQUIREMENTS.map(({ Icon, title, detail }) => (
              <li key={title} className="flex gap-4">
                <Icon size={28} className="shrink-0" aria-hidden />
                <div>
                  <p className="font-semibold">{title}</p>
                  {detail && <p className="text-ink-2">{detail}</p>}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[30rem]">Falta alguma coisa? Cadastre-se assim mesmo e veja como resolver.</p>
        </section>

        <section aria-labelledby="como-funciona">
          <h2 id="como-funciona" className="type-heading">
            Como funciona
          </h2>
          <ol className="mt-6 flex flex-col gap-6">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="flex gap-4">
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
      </div>

      <section aria-labelledby="restaurante" className="bg-fill">
        <div className="wrap flex flex-col gap-6 py-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="restaurante" className="type-heading">
              Tem restaurante?
            </h2>
            <p className="mt-2 max-w-[34rem]">Deixe seu contato para receber motoboys por turno quando abrirmos na sua cidade.</p>
          </div>
          <ButtonLink href="/restaurantes" tone="secondary" className="shrink-0">
            Quero motoboy no restaurante
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="perguntas" className="wrap py-16 lg:py-24">
        <h2 id="perguntas" className="type-heading">
          Perguntas
        </h2>
        <div className="mt-4 mb-10 max-w-[40rem] divide-y divide-line">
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
        <StartAgain />
      </section>
      <SiteFooter />
    </>
  );
}
