import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/brand/logo';
import { OfflineBanner } from './feedback';

/** Entrar e senha: uma coluna no celular, metade amarela com o logo no computador. */
export function SplitPage({ children }: { children: ReactNode }) {
  return (
    <>
      <OfflineBanner />
      <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
        <div data-surface="brand" className="bg-brand max-lg:h-16 lg:grid lg:place-items-center">
          <Link href="/" className="tap flex h-full w-fit items-center px-4 sm:px-8 lg:h-auto lg:p-0">
            <Logo className="h-8 w-auto lg:h-20" />
          </Link>
        </div>
        <main className="flex flex-col justify-start px-4 py-10 sm:px-8 lg:justify-center lg:px-20">
          <div className="w-full max-w-[25rem]">{children}</div>
        </main>
      </div>
    </>
  );
}
