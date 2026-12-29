'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller } from 'react-hook-form';
import { z } from 'zod';
import { useFlash } from '@/app/providers';
import { CityInput } from '@/features/places/city-input';
import { cityLabel } from '@/features/places/city';
import { homePath, stepPath } from '@/features/registration/steps';
import { StepFrame } from '@/features/registration/step-frame';
import { api } from '@/lib/api';
import { maskPhone } from '@/lib/masks';
import { cityRule, emailRule, mobileRule, nameRule, newPasswordRule } from '@/lib/rules';
import { LEGAL_VERSION } from '@/lib/site';
import { Button, TextButton, TextLink } from '@/ui/button';
import { CheckLine } from '@/ui/choice';
import { ErrorNotice } from '@/ui/feedback';
import { Field, FieldError, TextInput, fieldId } from '@/ui/field';
import { ErrorSummary, useApiForm } from '@/ui/form';
import { PasswordInput } from '@/ui/password-input';
import { rememberIdentifier } from './identifier';
import { signedInSchema, useEnter, useMe } from './session';
import { saveSignupDraft, signupDraft, signupSource } from './signup-draft';

const schema = z.object({
  whatsapp: mobileRule,
  city: cityRule,
  name: nameRule,
  email: emailRule,
  password: newPasswordRule,
  terms: z.boolean().refine(Boolean, 'Para criar a conta, marque que você aceita os termos e a política de privacidade.'),
  whatsapp_opt_in: z.boolean(),
});

export function SignupForm() {
  const router = useRouter();
  const me = useMe();
  const enter = useEnter();
  const { say } = useFlash();
  const [draft] = useState(signupDraft);
  const [editing, setEditing] = useState(!draft);

  useEffect(() => {
    if (me.data) router.replace(homePath(me.data));
  }, [me.data, router]);

  const form = useApiForm({
    schema,
    rename: { city_id: 'city', accepted_terms_version: 'terms', accepted_privacy_version: 'terms' },
    defaultValues: {
      whatsapp: draft?.whatsapp ?? '',
      city: draft?.city ?? null,
      name: '',
      email: '',
      password: '',
      terms: false,
      whatsapp_opt_in: false,
    },
    submit: async ({ name, whatsapp, email, password, city, whatsapp_opt_in }) => {
      const { user } = await api('/v1/auth/signup', signedInSchema, {
        method: 'POST',
        body: {
          name,
          whatsapp,
          email,
          password,
          whatsapp_opt_in,
          city_id: city?.id,
          accepted_terms_version: LEGAL_VERSION,
          accepted_privacy_version: LEGAL_VERSION,
          source: signupSource(),
        },
      });
      say('Salvo');
      enter(user, stepPath('functions'));
    },
  });
  const { register, control, errorOf } = form;
  // O número ou a cidade do resumo deu erro: abre os dois campos para a pessoa mudar.
  const open = editing || Boolean(errorOf('whatsapp') ?? errorOf('city'));
  const goLogin = (value: string) => () => rememberIdentifier(value);
  const taken = (message: string | undefined) => message?.includes('já tem cadastro');

  return (
    <StepFrame
      step={{ code: 'account', courier: true }}
      title="Crie sua conta"
      back={{ href: '/', label: 'Voltar' }}
      aside={
        <div className="rounded-md bg-fill p-4">
          <p className="font-semibold">Separe antes de começar</p>
          <ul className="mt-2 list-disc pl-5">
            <li>CNH</li>
            <li>Documento da moto (CRLV)</li>
            <li>Chave Pix</li>
            <li>Telefone de alguém para emergência</li>
          </ul>
        </div>
      }
    >
      <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
        <ErrorSummary summary={form.summary} />
        {!open && draft ? (
          <div>
            <div className="flex items-end justify-between gap-4 rounded-md bg-fill p-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-ink-2">WhatsApp</dt>
                <dd className="font-semibold">{maskPhone(draft.whatsapp)}</dd>
                <dt className="text-ink-2">Cidade</dt>
                <dd className="font-semibold">{cityLabel(draft.city)}</dd>
              </dl>
              <TextButton onClick={() => setEditing(true)}>Mudar</TextButton>
            </div>
            <p className="mt-2 text-small text-ink-2">É por este número que a equipe fala com você. Confira se está certo.</p>
          </div>
        ) : (
          <>
            <Field name="whatsapp" label="WhatsApp com DDD" hint="É por ele que a equipe fala com você." error={errorOf('whatsapp')}>
              <TextInput type="tel" inputMode="tel" autoComplete="tel" prefix="+55" mask={maskPhone} {...register('whatsapp')} />
            </Field>
            {taken(errorOf('whatsapp')) && (
              <TextLink href="/entrar" onClick={goLogin(form.getValues('whatsapp'))} className="-mt-3 self-start">
                Entrar
              </TextLink>
            )}
            <Field
              name="city"
              label="Cidade onde você quer trabalhar"
              hint="Escreva as primeiras letras e escolha na lista."
              error={errorOf('city')}
            >
              <Controller
                control={control}
                name="city"
                render={({ field }) => <CityInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} />}
              />
            </Field>
          </>
        )}
        <Field name="name" label="Nome completo" hint="Como está no seu documento." error={errorOf('name')}>
          <TextInput autoComplete="name" autoCapitalize="words" maxLength={120} {...register('name')} />
        </Field>
        <Field name="email" label="E-mail" hint="Serve para entrar na sua conta." error={errorOf('email')}>
          <TextInput type="email" inputMode="email" autoComplete="email" autoCapitalize="none" {...register('email')} />
        </Field>
        {taken(errorOf('email')) && (
          <TextLink href="/entrar" onClick={goLogin(form.getValues('email'))} className="-mt-3 self-start">
            Entrar
          </TextLink>
        )}
        <Field name="password" label="Senha" hint="Pelo menos 8 letras, números ou sinais." error={errorOf('password')}>
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </Field>
        <div>
          <CheckLine id={fieldId('terms')} invalid={Boolean(errorOf('terms'))} {...register('terms')}>
            Li e aceito os{' '}
            <TextLink href="/termos" target="_blank">
              termos de uso
            </TextLink>{' '}
            e a{' '}
            <TextLink href="/privacidade" target="_blank">
              política de privacidade
            </TextLink>
          </CheckLine>
          {errorOf('terms') && <FieldError>{errorOf('terms')}</FieldError>}
          <CheckLine {...register('whatsapp_opt_in')}>
            Quero receber avisos de vaga pelo WhatsApp <span className="text-ink-2">(opcional)</span>
          </CheckLine>
        </div>
        <p>O cadastro é para quem tem 18 anos ou mais.</p>
        {Boolean(form.failure) && <ErrorNotice error={form.failure} />}
        <Button type="submit" busy={form.busy} busyLabel="Criando sua conta" className="w-full sm:w-auto sm:self-start">
          Criar conta e continuar
        </Button>
        <TextLink href="/entrar" className="self-start" onClick={() => saveSignupDraft(null)}>
          Já tenho conta
        </TextLink>
      </form>
    </StepFrame>
  );
}
