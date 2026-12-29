'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller } from 'react-hook-form';
import { z } from 'zod';
import { useFlash } from '@/app/providers';
import type { City } from '@/features/places/city';
import { CityInput } from '@/features/places/city-input';
import { homePath } from '@/features/registration/steps';
import { StepFrame } from '@/features/registration/step-frame';
import { api } from '@/lib/api';
import { maskCep, maskCpf, maskPhone } from '@/lib/masks';
import { cepRule, cpfRule, emailRule, mobileRule, nameRule, newPasswordRule } from '@/lib/rules';
import { LEGAL_VERSION } from '@/lib/site';
import { Button, TextButton, TextLink } from '@/ui/button';
import { CheckLine } from '@/ui/choice';
import { ErrorNotice } from '@/ui/feedback';
import { Field, FieldError, TextInput, fieldId } from '@/ui/field';
import { ErrorSummary, useApiForm } from '@/ui/form';
import { PasswordInput } from '@/ui/password-input';
import { SupportButton } from '@/ui/support-button';
import { rememberIdentifier } from './identifier';
import { signedInSchema, useEnter, useMe } from './session';
import { saveSignupDraft, signupDraft, signupSource } from './signup-draft';

const schema = z.object({
  whatsapp: mobileRule,
  cep: cepRule,
  /** Só aparece quando a API não descobre a cidade pelo CEP. */
  city: z.custom<City | null>(),
  name: nameRule,
  cpf: cpfRule,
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
  const [editing, setEditing] = useState(!draft?.cep);

  useEffect(() => {
    if (me.data) router.replace(homePath(me.data));
  }, [me.data, router]);

  const form = useApiForm({
    schema,
    rename: { city_id: 'city', accepted_terms_version: 'terms', accepted_privacy_version: 'terms' },
    defaultValues: {
      whatsapp: draft?.whatsapp ?? '',
      cep: draft?.cep ?? '',
      city: null,
      name: '',
      cpf: '',
      email: '',
      password: '',
      terms: false,
      whatsapp_opt_in: false,
    },
    submit: async ({ name, cpf, whatsapp, email, password, cep, city, whatsapp_opt_in }) => {
      const { user } = await api('/v1/auth/signup', signedInSchema, {
        method: 'POST',
        body: {
          name,
          cpf,
          whatsapp,
          cep,
          email,
          password,
          whatsapp_opt_in,
          city_id: city?.id,
          accepted_terms_version: LEGAL_VERSION,
          accepted_privacy_version: LEGAL_VERSION,
          source: signupSource(),
        },
      });
      say('Conta criada');
      enter(user);
    },
  });
  const { register, control, errorOf } = form;
  // O número ou o CEP do resumo deu erro: abre os dois campos, e eles ficam. Fechar ao corrigir mostraria o dado antigo.
  if (!editing && (errorOf('whatsapp') ?? errorOf('cep'))) setEditing(true);
  // Uma vez aberto, o campo de cidade fica: sumir com ele ao escolher deixaria a pessoa sem ver o que marcou.
  const [asksCity, setAsksCity] = useState(false);
  if (errorOf('city') && !asksCity) setAsksCity(true);
  const goLogin = (value: string) => () => rememberIdentifier(value);
  const taken = (message: string | undefined) => message?.includes('já tem cadastro');

  return (
    <StepFrame
      title="Crie sua conta"
      intro="Com ela você já entra. Para ver vaga, depois você completa o cadastro."
      back={{ href: '/', label: 'Voltar' }}
    >
      <form method="post" onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
        <ErrorSummary summary={form.summary} />
        {!editing && draft ? (
          <div>
            <div className="flex items-end justify-between gap-4 rounded-md bg-fill p-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-ink-2">WhatsApp</dt>
                <dd className="font-semibold">{maskPhone(draft.whatsapp)}</dd>
                <dt className="text-ink-2">CEP</dt>
                <dd className="font-semibold">{maskCep(draft.cep)}</dd>
              </dl>
              <TextButton onClick={() => setEditing(true)}>Mudar</TextButton>
            </div>
            <p className="mt-2 text-small text-ink-2">É por este número que a equipe fala com você. Confira se está certo.</p>
          </div>
        ) : (
          <>
            <Field name="whatsapp" label="Seu WhatsApp com DDD" hint="É por ele que a equipe fala com você." error={errorOf('whatsapp')}>
              <TextInput
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                prefix="+55"
                mask={maskPhone}
                // Só quando a pessoa tocou em "Mudar". Com erro, o foco é do resumo.
                autoFocus={Boolean(draft?.cep) && !errorOf('whatsapp') && !errorOf('cep')}
                {...register('whatsapp')}
              />
            </Field>
            {taken(errorOf('whatsapp')) && (
              <TextLink href="/entrar" onClick={goLogin(form.getValues('whatsapp'))} className="-mt-3 self-start">
                Entrar
              </TextLink>
            )}
            <Field name="cep" label="CEP de casa" hint="É por ele que sabemos a sua cidade." error={errorOf('cep')}>
              <TextInput inputMode="numeric" autoComplete="postal-code" mask={maskCep} {...register('cep')} />
            </Field>
          </>
        )}
        {asksCity && (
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
        )}
        <Field name="name" label="Nome completo" hint="Como está no seu documento." error={errorOf('name')}>
          <TextInput autoComplete="name" autoCapitalize="words" maxLength={120} {...register('name')} />
        </Field>
        <Field name="cpf" label="CPF" hint="Usamos para conferir seus documentos." error={errorOf('cpf')}>
          <TextInput inputMode="numeric" autoComplete="off" mask={maskCpf} {...register('cpf')} />
        </Field>
        {errorOf('cpf')?.includes('outro cadastro') && (
          <div className="-mt-3 flex flex-col items-start gap-3">
            <TextLink href="/entrar">Entrar</TextLink>
            <SupportButton
              text="Oi, meu CPF já está em outro cadastro no Freela Delivery. Meu nome é "
              whatsappLabel="Falar com a equipe"
            />
          </div>
        )}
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
            {/* Sem a área de toque maior: em linhas vizinhas, uma cobriria a outra. */}
            Li e aceito os{' '}
            <TextLink href="/termos" target="_blank" className="after:hidden">
              termos de uso
            </TextLink>{' '}
            e a{' '}
            <TextLink href="/privacidade" target="_blank" className="after:hidden">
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
          Criar conta
        </Button>
        <TextLink href="/entrar" className="self-start" onClick={() => saveSignupDraft(null)}>
          Já tenho conta
        </TextLink>
      </form>
    </StepFrame>
  );
}
