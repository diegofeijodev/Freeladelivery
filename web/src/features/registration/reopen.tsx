'use client';

import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/ui/dialog';

/** Cadastro aprovado volta para análise quando muda algo que a equipe conferiu. Avisa antes de mudar. */
export function useReopenWarning(approved: boolean) {
  const [open, setOpen] = useState(false);
  const answer = useRef<(go: boolean) => void>(null);
  const reply = (go: boolean) => {
    setOpen(false);
    answer.current?.(go);
  };
  const ask = (reopens: boolean): Promise<boolean> => {
    if (!approved || !reopens) return Promise.resolve(true);
    setOpen(true);
    return new Promise((resolve) => (answer.current = resolve));
  };
  const dialog = (
    <ConfirmDialog
      open={open}
      onClose={() => reply(false)}
      onConfirm={() => reply(true)}
      title="Mudar isto faz a equipe conferir de novo"
      description={'Seu cadastro volta para "Em análise" até a equipe olhar.'}
      confirm="Mudar e enviar para análise"
      cancel="Deixar como está"
    />
  );
  return { ask, dialog };
}
