'use client';

import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useFlash } from '@/app/providers';
import { ApiError, api } from '@/lib/api';
import { newPasswordRule } from '@/lib/rules';
import { Button, ButtonLink } from '@/ui/button';
import { ErrorNotice } from '@/ui/feedback';
import { Field } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { PasswordInput } from '@/ui/password-input';
import { signedInSchema, useEnter } from './session';

const schema = z.object({ password: newPasswordRule });

/** O código vem depois do `#`: essa parte do endereço não vai para o servidor nem fica em registro de acesso. */
export function ResetForm() {
  const [token, setToken] = useState<string | null>(null);
  const enter = useEnter();
  const { say } = useFlash();
  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const form = useApiForm({
    schema,
    defaultValues: { password: '' },
    submit: async ({ password }) => {
      const { user } = await api('/v1/auth/reset-password', signedInSchema, { method: 'POST', body: { token, password } });
      say('Senha nova salva');
      enter(user);
    },
  });

  const expired = token === '' || (form.failure instanceof ApiError && form.failure.code === 'RESET_LINK_INVALID');
  if (expired) {
    return (
      <div className="flex flex-col items-start gap-6">
        <h1 className="type-title">Este link não vale mais</h1>
        <p>Peça um novo.</p>
        <ButtonLink href="/esqueci-a-senha">Pedir outro link</ButtonLink>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
      <h1 className="type-title">Crie sua senha nova</h1>
      <Field name="password" label="Senha nova" hint="Pelo menos 8 letras, números ou sinais." error={form.errorOf('password')}>
        <PasswordInput autoComplete="new-password" enterKeyHint="go" {...form.register('password')} />
      </Field>
      {form.failure && <ErrorNotice error={form.failure} />}
      <Button type="submit" busy={form.busy} busyLabel="Salvando" className="w-full">
        Salvar senha e entrar
      </Button>
    </form>
  );
}
