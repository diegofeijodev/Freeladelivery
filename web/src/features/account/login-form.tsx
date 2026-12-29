'use client';

import { useEffect, useState } from 'react';
import { z } from 'zod';
import { ApiError, api } from '@/lib/api';
import { SUPPORT_EMAIL, support } from '@/lib/site';
import { Button, ButtonLink, TextButton, TextLink } from '@/ui/button';
import { ErrorNotice } from '@/ui/feedback';
import { Field, TextInput } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { PasswordInput } from '@/ui/password-input';
import { rememberIdentifier, typedIdentifier } from './identifier';
import { pathAfterLogin } from '@/features/registration/steps';
import { useRouter } from 'next/navigation';
import { signedInSchema, useEnter, useMe } from './session';

const schema = z
  .object({ identifier: z.string(), password: z.string() })
  .refine(({ identifier, password }) => identifier.trim() && password, {
    path: ['password'],
    message: 'Digite seu WhatsApp ou e-mail e a senha.',
  });

export function LoginForm({ returnTo }: { returnTo: string | null }) {
  const enter = useEnter();
  const router = useRouter();
  const me = useMe();
  const [initial] = useState(() => typedIdentifier());
  // Quem já entrou e abriu esta página de novo vai direto. Roda também logo depois do login: o destino tem de ser o mesmo.
  useEffect(() => {
    if (me.data) router.replace(pathAfterLogin(me.data, returnTo));
  }, [me.data, router, returnTo]);

  const form = useApiForm({
    schema,
    defaultValues: { identifier: initial, password: '' },
    submit: async (body) => {
      try {
        const { user } = await api('/v1/auth/login', signedInSchema, { method: 'POST', body });
        enter(user, returnTo);
      } catch (error) {
        form.setValue('password', '');
        throw error;
      }
    },
  });
  const locked = form.failure instanceof ApiError && form.failure.code === 'ACCOUNT_LOCKED';
  const keep = () => rememberIdentifier(form.getValues('identifier'));

  return (
    <form method="post" onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
      <h1 className="type-title">Entrar</h1>
      {returnTo && <p className="-mt-3 text-ink-2">Entre na sua conta para continuar.</p>}
      <Field name="identifier" label="WhatsApp ou e-mail">
        <TextInput inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} {...form.register('identifier')} />
      </Field>
      <Field name="password" label="Senha" error={form.formState.isSubmitted ? form.errorOf('password') : undefined}>
        <PasswordInput autoComplete="current-password" enterKeyHint="go" {...form.register('password')} />
      </Field>
      {form.failure && <ErrorNotice error={form.failure} />}
      {locked && (
        <ButtonLink href="/esqueci-a-senha" tone="secondary" onClick={keep}>
          Criar senha nova
        </ButtonLink>
      )}
      <Button type="submit" busy={form.busy} busyLabel="Entrando" className="w-full">
        Entrar
      </Button>
      <div className="flex flex-col items-start gap-5">
        <TextLink href="/esqueci-a-senha" onClick={keep}>
          Esqueci a senha
        </TextLink>
        <TextLink href="/cadastro">Quero me cadastrar</TextLink>
      </div>
    </form>
  );
}

const forgotSchema = z.object({ identifier: z.string().refine((value) => value.trim(), 'Digite seu WhatsApp ou e-mail.') });
const channelSchema = z.object({ channel: z.enum(['email', 'support']) });

/** Quem responde por onde vai o link é a API. A resposta é a mesma com ou sem conta. */
export function ForgotForm({ supportButton }: { supportButton: React.ReactNode }) {
  const [channel, setChannel] = useState<'email' | 'support' | null>(null);
  const [initial] = useState(() => typedIdentifier());
  const form = useApiForm({
    schema: forgotSchema,
    defaultValues: { identifier: initial },
    submit: async (body) => setChannel((await api('/v1/auth/forgot-password', channelSchema, { method: 'POST', body })).channel),
  });
  if (channel === 'support') {
    return (
      <div role="status" className="flex flex-col gap-6">
        <p>
          {support('').byWhatsapp
            ? 'Peça um link à equipe. Escreva do número que está no seu cadastro.'
            : `Peça um link à equipe por ${SUPPORT_EMAIL}. Escreva do e-mail que está no seu cadastro e diga seu nome e o número do seu WhatsApp.`}
        </p>
        {supportButton}
      </div>
    );
  }
  if (channel === 'email') {
    return (
      <div role="status" className="flex flex-col items-start gap-6">
        <p>Se houver uma conta com esses dados, o link chega no e-mail dela em alguns minutos. Ele vale por 1 hora.</p>
        <TextButton onClick={() => setChannel('support')}>Prefiro pedir para a equipe</TextButton>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
      <Field name="identifier" label="WhatsApp ou e-mail" error={form.errorOf('identifier')}>
        <TextInput
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          {...form.register('identifier')}
        />
      </Field>
      {form.failure && <ErrorNotice error={form.failure} />}
      <Button type="submit" busy={form.busy} busyLabel="Enviando" className="w-full">
        Continuar
      </Button>
    </form>
  );
}
