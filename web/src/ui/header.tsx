'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Helmet, Logo } from '@/brand/logo';
import { useLogout } from '@/features/account/session';
import { support } from '@/lib/site';
import { ButtonLink, TextButton, TextLink } from './button';
import { OfflineBanner } from './feedback';
import { ListIcon, WhatsappLogoIcon, XIcon } from './icons';

const SIGNUP = { href: '/cadastro', label: 'Cadastre-se' };
const HELP_TEXT = 'Oi, vim pelo site do Freela Delivery.';
const NAV_LINK = 'tap whitespace-nowrap font-semibold underline-offset-4 hover:underline';

interface NavItem {
  href: string;
  label: string;
  /** Fica só no menu do celular: no computador, a seção já está na primeira tela e o toque não levaria a lugar nenhum. */
  menuOnly?: boolean;
}

/** Faixa branca das páginas abertas. Fica no topo enquanto a página rola. No celular, os atalhos vão para o menu. */
export function SiteHeader({ links, action = SIGNUP }: { links: NavItem[]; action?: NavItem }) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const help = support(HELP_TEXT);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => !header.current?.contains(event.target as Node) && setOpen(false);
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <header
      ref={header}
      onBlur={({ currentTarget, relatedTarget }) => relatedTarget && !currentTarget.contains(relatedTarget) && setOpen(false)}
      className="site-header sticky top-0 z-30 border-b border-line bg-paper"
    >
      <div className="wrap flex h-16 items-center justify-between gap-4 lg:h-18">
        <div className="flex items-center gap-4">
          <Link href="/" className="tap block shrink-0">
            <Logo className="h-7 w-auto sm:h-8 lg:h-9" />
          </Link>
          {help.byWhatsapp && (
            <a href={help.href} target="_blank" rel="noreferrer" aria-label="Falar com a equipe no WhatsApp" className="tap max-xl:hidden">
              <WhatsappLogoIcon size={24} aria-hidden />
            </a>
          )}
        </div>
        <nav aria-label="Principal" className="flex items-center gap-6 max-lg:hidden xl:gap-9">
          {links
            .filter(({ menuOnly }) => !menuOnly)
            .map(({ href, label }) => (
              <Link key={href} href={href} className={NAV_LINK}>
                {label}
              </Link>
            ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-6">
          <Link href="/entrar" className={clsx(NAV_LINK, 'max-sm:hidden')}>
            Entrar
          </Link>
          <ButtonLink href={action.href} size="compact" className="whitespace-nowrap max-sm:px-3">
            {action.label}
          </ButtonLink>
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls="menu"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setOpen(!open)}
            className="-mr-2.5 grid size-11 place-items-center rounded-sm active:bg-fill lg:hidden"
          >
            {open ? <XIcon size={24} weight="bold" aria-hidden /> : <ListIcon size={24} weight="bold" aria-hidden />}
          </button>
        </div>
      </div>
      <nav
        id="menu"
        aria-label="Menu"
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-b border-line bg-paper shadow-float lg:hidden"
      >
        <ul className="wrap divide-y divide-line py-2">
          {[...links, { href: '/entrar', label: 'Entrar' }].map(({ href, label }) => (
            <li key={href}>
              <Link href={href} onClick={() => setOpen(false)} className="flex min-h-13 items-center font-semibold">
                {label}
              </Link>
            </li>
          ))}
          <li>
            <a
              href={help.href}
              target={help.byWhatsapp ? '_blank' : undefined}
              rel="noreferrer"
              className="flex min-h-13 items-center font-semibold"
            >
              Falar com a equipe
            </a>
          </li>
        </ul>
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
