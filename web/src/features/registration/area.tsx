'use client';

import type { ReactNode } from 'react';
import { useRequired } from '@/features/account/session';
import { ButtonLink } from '@/ui/button';
import { ErrorNotice, Loading, Skeleton } from '@/ui/feedback';
import { AppHeader } from '@/ui/header';
import type { Registration } from './codes';
import { useRegistration } from './data';

export function Forbidden({ staff }: { staff: boolean }) {
  return (
    <main className="wrap flex flex-col items-start gap-6 py-16">
      <h1 className="type-title">Você não tem acesso a esta página</h1>
      <ButtonLink href={staff ? '/equipe' : '/painel'}>{staff ? 'Ir para o painel da equipe' : 'Ir para o meu cadastro'}</ButtonLink>
    </main>
  );
}

/** Área de quem se cadastrou: exige login e entrega o cadastro pronto para a tela. */
export function ProfessionalArea({ children }: { children: (registration: Registration) => ReactNode }) {
  const { user, forbidden, error, retry } = useRequired('professional');
  const registration = useRegistration(Boolean(user));
  const failure = error ?? (registration.data ? null : registration.error);
  return (
    <>
      <AppHeader name={user?.name} />
      {forbidden ? (
        <Forbidden staff />
      ) : failure ? (
        <main className="wrap py-16">
          <ErrorNotice
            error={failure}
            title="Seu cadastro não abriu. Ele continua salvo."
            onRetry={() => void (error ? retry() : registration.refetch())}
          />
        </main>
      ) : registration.data ? (
        children(registration.data)
      ) : (
        <main className="wrap py-10">
          <Loading>
            <Skeleton className="h-6 w-32" />
            <Skeleton className="mt-4 h-9 w-72 max-w-full" />
            <Skeleton className="mt-8 h-13 max-w-[35rem]" />
            <Skeleton className="mt-6 h-13 max-w-[35rem]" />
            <Skeleton className="mt-6 h-13 max-w-[35rem]" />
          </Loading>
        </main>
      )}
    </>
  );
}
