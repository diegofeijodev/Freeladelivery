import type { ReactNode } from 'react';
import { isoToDate } from '@/lib/masks';
import { LEGAL_VERSION, SUPPORT_EMAIL } from '@/lib/site';
import { SiteFooter } from '@/ui/footer';
import { SiteHeader } from '@/ui/header';

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** Texto legal: título, versão, índice e uma coluna estreita. */
export function LegalPage({ title, intro, sections }: { title: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <>
      <SiteHeader
        links={[
          { href: '/', label: 'Para motoboys' },
          { href: '/restaurantes', label: 'Para restaurantes' },
        ]}
      />
      <main className="wrap py-10 lg:py-16">
        <article className="mx-auto max-w-[38rem] [&_ul]:list-disc [&_ul]:pl-5">
          <h1 className="type-title">{title}</h1>
          <p className="mt-2 text-ink-2">Versão de {isoToDate(LEGAL_VERSION)}</p>
          <div className="mt-6 flex flex-col gap-4">{intro}</div>
          <nav aria-label="Índice" className="mt-8 border-y border-line py-2">
            <ol>
              {sections.map(({ id, title: name }) => (
                <li key={id}>
                  <a href={`#${id}`} className="flex min-h-11 items-center font-semibold underline underline-offset-4">
                    {name}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          {sections.map(({ id, title: name, body }) => (
            <section key={id} aria-labelledby={id} className="mt-10">
              <h2 id={id} className="type-heading">
                {name}
              </h2>
              <div className="mt-3 flex flex-col gap-4">{body}</div>
            </section>
          ))}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

export const Items = ({ children }: { children: ReactNode[] }) => (
  <ul className="flex flex-col gap-2">
    {children.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);

export const MailLink = () => (
  <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-block font-semibold underline underline-offset-4">
    {SUPPORT_EMAIL}
  </a>
);

export const COMPANY =
  'Freela Fretes Transportadora Digital Ltda., CNPJ 68.244.526/0001-50, com sede na Rua Hilda Del Nero Bisquolo, 102, sala 410, Jardim Flórida, Jundiaí, SP, CEP 13208-703';
