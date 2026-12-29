'use client';

import { useEffect } from 'react';
import { DocumentList } from '@/features/documents/document-list';
import { BackLink } from '@/ui/button';
import type { Registration } from './codes';
import { useReopenWarning } from './reopen';

export function DocumentsPage({ registration }: { registration: Registration }) {
  const reopen = useReopenWarning(registration.status === 'approved');
  // O bloco só existe depois que o cadastro carrega, então o navegador não acha o `#` sozinho.
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <main className="wrap pt-5 pb-16 lg:pt-10 lg:pb-24">
      <BackLink href="/painel">Seu cadastro</BackLink>
      <h1 className="type-title mt-6">Documentos</h1>
      <p className="mt-2 mb-8 text-ink-2">Só a equipe do Freela Delivery abre estes arquivos, para conferir seu cadastro.</p>
      <DocumentList registration={registration} beforeChange={() => reopen.ask(true)} detailed />
      {reopen.dialog}
    </main>
  );
}
