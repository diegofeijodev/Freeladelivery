'use client';

import clsx from 'clsx';
import { useSyncExternalStore, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { Button } from './button';
import { WarningCircleIcon, WifiSlashIcon } from './icons';

/** Falha de tela ou de envio. No erro 500 mostra o código, para a pessoa mandar à equipe. */
export function ErrorNotice({
  error,
  title,
  onRetry,
  className,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const known = error instanceof ApiError ? error : null;
  return (
    <div role="alert" className={clsx('flex flex-col items-start gap-3', className)}>
      <p className="flex items-start gap-2 font-semibold text-error-text">
        <WarningCircleIcon size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
        <span>{title ?? known?.message ?? 'Algo deu errado do nosso lado. Tente de novo em instantes.'}</span>
      </p>
      {known && known.status >= 500 && known.requestId && (
        <p className="text-small break-all text-ink-2">Código do erro: {known.requestId}</p>
      )}
      {onRetry && (
        <Button tone="secondary" size="compact" onClick={onRetry}>
          Tentar de novo
        </Button>
      )}
    </div>
  );
}

const subscribe = (notify: () => void) => {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
};

export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <p role="status" className="flex items-center justify-center gap-2 bg-ink px-4 py-2.5 text-center text-small font-semibold text-paper">
      <WifiSlashIcon size={18} weight="bold" className="shrink-0" aria-hidden />
      Você está sem internet. O que digitou continua nesta tela.
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('late rounded-md bg-fill-2', className)} />;
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div aria-busy="true">
      <span role="status" className="sr-only">
        Carregando
      </span>
      {children}
    </div>
  );
}
