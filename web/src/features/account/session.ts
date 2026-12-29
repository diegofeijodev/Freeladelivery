'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { z } from 'zod';
import { STEP_CODES, statusCode } from '@/features/registration/codes';
import { pathAfterLogin } from '@/features/registration/steps';
import { ApiError, api, apiVoid } from '@/lib/api';
import { dropAllDrafts } from '@/ui/drafts';
import { saveSignupDraft } from './signup-draft';

/** Mesmo corpo em entrar, criar conta, senha nova e `GET /v1/auth/me`. */
export const signedInSchema = z.object({
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    whatsapp: z.string().nullable(),
    is_staff: z.boolean(),
    registration: z.object({ status: statusCode, next_step: z.enum(STEP_CODES).nullable() }).nullable(),
  }),
});
export type SignedUser = z.infer<typeof signedInSchema>['user'];

/** `null` é "ninguém entrou". Falha de internet é erro, e não deve mandar a pessoa para "Entrar". */
export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: async ({ signal }): Promise<SignedUser | null> => {
      try {
        return (await api('/v1/auth/me', signedInSchema, { signal })).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    networkMode: 'always',
  });

/** Guarda a pessoa que entrou e abre o lugar certo para ela. */
export function useEnter() {
  const client = useQueryClient();
  const router = useRouter();
  return (user: SignedUser, returnTo?: string | null) => {
    client.clear();
    client.setQueryData(['me'], user);
    router.replace(pathAfterLogin(user, returnTo));
  };
}

export function useLogout() {
  const client = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => apiVoid('/v1/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      router.replace('/entrar');
      client.clear();
      dropAllDrafts();
      saveSignupDraft(null);
    },
  });
}

/** Página que exige login. Sem sessão, manda entrar e guarda o caminho de volta. */
export function useRequired(role: 'professional' | 'staff') {
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  const user = me.data;
  const allowed = user ? user.is_staff === (role === 'staff') : false;
  useEffect(() => {
    if (user === null) router.replace(`/entrar?voltar=${encodeURIComponent(path + window.location.search)}`);
  }, [user, router, path]);
  return {
    user: allowed ? user : undefined,
    forbidden: Boolean(user) && !allowed,
    error: me.data === undefined ? me.error : null,
    retry: me.refetch,
  };
}
