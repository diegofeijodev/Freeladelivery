'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Helmet, Logo } from '@/brand/logo';
import { useLogout } from '@/features/account/session';
import { TextButton, TextLink } from './button';
import { OfflineBanner } from './feedback';

/** Cabeçalho das páginas abertas. Fica dentro da área amarela da página. */
export function SiteHeader({ other }: { other: { href: string; label: string } }) {
  return (
    <header className="wrap flex h-16 items-center justify-between gap-4 lg:h-20">
      <Link href="/" className="tap block">
        <Logo className="h-8 w-auto lg:h-10" />
      </Link>
      <nav aria-label="Principal" className="flex items-center gap-8">
        <TextLink href={other.href} className="max-sm:hidden">
          {other.label}
        </TextLink>
        <TextLink href="/entrar">Entrar</TextLink>
      </nav>
    </header>
  );
}

/** Faixa amarela de quem já entrou: cadastro, painel e equipe. */
export function AppHeader({ name, children }: { name?: string; children?: ReactNode }) {
  const logout = useLogout();
  return (
    <>
      <header data-surface="brand" className="bg-brand">
        <div className="wrap flex min-h-14 flex-wrap items-center gap-x-8 lg:min-h-16">
          <Link href="/" aria-label="Freela Delivery, início" className="tap block">
            <Helmet className="h-9 w-auto lg:hidden" />
            <Logo className="h-8 w-auto max-lg:hidden" aria-hidden />
          </Link>
          {children}
          <div className="ml-auto flex items-center gap-6">
            {name && <span className="max-w-56 truncate max-lg:hidden">{name}</span>}
            <TextButton className="py-2" onClick={() => logout.mutate()}>
              {logout.isPending ? 'Saindo' : 'Sair'}
            </TextButton>
          </div>
        </div>
      </header>
      <OfflineBanner />
      {logout.isError && (
        <p role="alert" className="wrap pt-4 text-small font-semibold text-danger">
          Não deu para sair agora. Confira a internet e tente de novo.
        </p>
      )}
    </>
  );
}

export function SiteFooter() {
  return (
    <footer data-surface="ink" className="bg-ink text-paper">
      <div className="wrap flex flex-col gap-8 py-12 lg:flex-row lg:items-center lg:justify-between">
        <Logo className="h-10 w-auto self-start text-brand" />
        <nav aria-label="Rodapé" className="flex flex-col items-start gap-5 lg:flex-row lg:gap-8">
          <TextLink href="/restaurantes">Para restaurantes</TextLink>
          <TextLink href="/termos">Termos de uso</TextLink>
          <TextLink href="/privacidade">Política de privacidade</TextLink>
          <a
            href="https://www.instagram.com/freeladelivery"
            rel="noreferrer"
            target="_blank"
            className="tap font-semibold underline underline-offset-4"
          >
            @freeladelivery no Instagram
          </a>
        </nav>
        <p className="text-small text-ink-2">Freela Delivery, {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}
