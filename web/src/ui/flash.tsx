'use client';

import { useEffect, useState } from 'react';
import { useFlash } from '@/app/providers';
import { CheckCircleIcon } from './icons';

/** Mostra o aviso que veio da página anterior. Entra depois da página, para o leitor de tela anunciar. */
export function FlashLine() {
  const { message, say } = useFlash();
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    setShown(message);
    say(null);
  }, [message, say]);
  return (
    <p role="status" className="min-h-6 text-small font-semibold">
      {shown && (
        <span className="inline-flex animate-settle items-center gap-1.5">
          <CheckCircleIcon size={20} weight="fill" className="text-success" aria-hidden />
          {shown}
        </span>
      )}
    </p>
  );
}
