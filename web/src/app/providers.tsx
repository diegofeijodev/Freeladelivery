'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { rememberSource } from '@/features/account/signup-draft';
import { ApiError } from '@/lib/api';

/** Aviso curto que atravessa a troca de página: "Salvo", "Alteração salva". Some na página seguinte. */
interface Flash {
  message: string | null;
  say: (message: string | null) => void;
}
const FlashContext = createContext<Flash>({ message: null, say: () => {} });
export const useFlash = () => useContext(FlashContext);

const newClient = () => {
  const client: QueryClient = new QueryClient({
    // Sessão vencida em qualquer chamada: a conta guardada não vale mais, e quem depende dela manda para "Entrar".
    queryCache: new QueryCache({ onError: (error) => expired(client, error) }),
    mutationCache: new MutationCache({ onError: (error) => expired(client, error) }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (count, error) => count < 1 && error instanceof ApiError && (error.offline || error.status >= 500),
      },
      // Sem isto, salvar sem internet ficaria "Salvando" para sempre em vez de avisar.
      mutations: { networkMode: 'always' },
    },
  });
  return client;
};

const expired = (client: QueryClient, error: unknown) => {
  if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') client.setQueryData(['me'], null);
};

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(newClient);
  const [message, setMessage] = useState<string | null>(null);
  const say = useCallback((next: string | null) => setMessage(next), []);
  const flash = useMemo(() => ({ message, say }), [message, say]);
  useEffect(() => rememberSource(window.location.search), []);
  return (
    <QueryClientProvider client={client}>
      <FlashContext value={flash}>{children}</FlashContext>
    </QueryClientProvider>
  );
}
