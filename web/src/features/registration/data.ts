'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { SignedUser } from '@/features/account/session';
import { ANSWER_LIMIT_MS, API_URL, ApiError, OFFLINE_MESSAGE, api, errorFrom } from '@/lib/api';
import { registrationSchema, type DocumentKind, type Registration } from './codes';

const KEY = ['registration'];

export const useRegistration = (enabled = true) =>
  useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => api('/v1/registration', registrationSchema, { signal }),
    enabled,
    networkMode: 'always',
  });

/** Toda rota que muda o cadastro devolve o cadastro inteiro. Guarda aqui e acerta o resumo que fica junto da conta. */
export function useKeepRegistration() {
  const client = useQueryClient();
  return (registration: Registration) => {
    const { status, next_step, account } = registration;
    client.setQueryData(KEY, registration);
    client.setQueryData<SignedUser | null>(['me'], (user) => user && { ...user, name: account.name, registration: { status, next_step } });
    return registration;
  };
}

const SETTLE_MS = 1000;

/**
 * Quem cancela no fim do envio pode chegar tarde: a API já recebeu tudo e gravou. Relê depois que ela terminou, para a tela
 * mostrar o documento que vale.
 */
export function useRecheckRegistration() {
  const client = useQueryClient();
  return () =>
    window.setTimeout(() => {
      void client.invalidateQueries({ queryKey: KEY });
      void client.invalidateQueries({ queryKey: ['me'] });
    }, SETTLE_MS);
}

export const change = (method: 'PUT' | 'PATCH' | 'POST', path: string, body?: unknown) =>
  api(`/v1/registration/${path}`, registrationSchema, { method, body });

interface Sending {
  onProgress: (percent: number) => void;
  /** Para o botão "Cancelar". */
  signal: AbortSignal;
}

/**
 * `XMLHttpRequest` porque `fetch` não diz quanto já foi enviado. O prazo conta o tempo parado, e não o total: PDF grande em
 * internet lenta demora, mas anda.
 */
export function uploadDocument(kind: DocumentKind, file: File, { onProgress, signal }: Sending): Promise<Registration> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    let timer: number | undefined;
    const giveUpIfStuck = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => request.abort(), ANSWER_LIMIT_MS);
    };
    const form = new FormData();
    form.append('file', file);
    request.open('PUT', `${API_URL}/v1/registration/documents/${kind}`);
    request.withCredentials = true;
    request.upload.onprogress = ({ loaded, total, lengthComputable }) => {
      giveUpIfStuck();
      if (lengthComputable) onProgress(Math.round((loaded / total) * 100));
    };
    request.onloadend = () => window.clearTimeout(timer);
    request.onerror = () => reject(new ApiError(0, 'OFFLINE', OFFLINE_MESSAGE));
    request.onabort = request.onerror;
    signal.addEventListener('abort', () => request.abort(), { once: true });
    request.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(request.responseText);
      } catch {
        // Resposta que não é da nossa API, como a de um servidor no caminho: segue como erro sem texto.
      }
      if (request.status >= 400) return reject(errorFrom(request.status, body, request.getResponseHeader('x-request-id')));
      const parsed = registrationSchema.safeParse(body);
      if (parsed.success) resolve(parsed.data);
      else reject(parsed.error);
    };
    giveUpIfStuck();
    request.send(form);
  });
}
