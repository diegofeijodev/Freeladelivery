'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { useRequired } from '@/features/account/session';
import { Forbidden } from '@/features/registration/area';
import { ErrorNotice, Loading, Skeleton } from '@/ui/feedback';
import { AppHeader } from '@/ui/header';

const TABS = [
  { href: '/equipe', label: 'Cadastros' },
  { href: '/equipe/restaurantes', label: 'Restaurantes' },
  { href: '/equipe/valores', label: 'Valores' },
];

/** Área da equipe: três abas à vista, também no celular. */
export function StaffArea({ children }: { children: ReactNode }) {
  const { user, forbidden, error, retry } = useRequired('staff');
  const path = usePathname();
  const current = TABS.findLast((tab) => path === tab.href || path.startsWith(`${tab.href}/`));
  return (
    <>
      <AppHeader name={user?.name}>
        {user && (
          <nav aria-label="Equipe" className="flex gap-6 max-lg:order-last max-lg:w-full">
            {TABS.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={tab === current ? 'page' : undefined}
                className={clsx(
                  'flex min-h-12 items-center border-b-3 pt-0.5 font-semibold',
                  tab === current ? 'border-ink' : 'border-transparent hover:border-ink/40',
                )}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        )}
      </AppHeader>
      <main className="wrap pt-6 pb-16 lg:pt-8">
        {forbidden ? (
          <Forbidden staff={false} />
        ) : error ? (
          <ErrorNotice error={error} onRetry={() => void retry()} />
        ) : user ? (
          <Suspense fallback={null}>{children}</Suspense>
        ) : (
          <Loading>
            <Skeleton className="h-9 w-56" />
            <Skeleton className="mt-8 h-28" />
          </Loading>
        )}
      </main>
    </>
  );
}
