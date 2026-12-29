'use client';

import { useRouter } from 'next/navigation';
import { Controller, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useFlash } from '@/app/providers';
import { CityInput } from '@/features/places/city-input';
import { digits, maskPhone } from '@/lib/masks';
import { cityRule, emailRule, mobileRule, nameRule } from '@/lib/rules';
import { Button } from '@/ui/button';
import { ErrorNotice } from '@/ui/feedback';
import { Field, TextInput } from '@/ui/field';
import { ErrorSummary, useApiForm } from '@/ui/form';
import { PasswordInput } from '@/ui/password-input';
import type { Registration } from './codes';
import { change, useKeepRegistration } from './data';
import { useReopenWarning } from './reopen';
import { StepFrame } from './step-frame';
import { stepPath } from './steps';

const schemaFor = (opensAccount: (values: { whatsapp: string; email: string }) => boolean) =>
  z
    .object({ name: nameRule, whatsapp: mobileRule, email: emailRule, city: cityRule, password: z.string() })
    .superRefine((values, context) => {
      if (opensAccount(values) && !values.password)
        context.addIssue({ code: 'custom', path: ['password'], message: 'Digite sua senha atual.' });
    });

/** "Sua conta". WhatsApp e e-mail abrem a conta, então mudar um deles pede a senha. */
export function AccountPage({ registration, fromReview }: { registration: Registration; fromReview: boolean }) {
  const { account, status } = registration;
  const router = useRouter();
  const keep = useKeepRegistration();
  const { say } = useFlash();
  const reopen = useReopenWarning(status === 'approved');
  const back = fromReview ? { href: stepPath('review'), label: 'Revisão' } : { href: '/painel', label: 'Seu cadastro' };
  const opensAccount = ({ whatsapp, email }: { whatsapp: string; email: string }) =>
    digits(whatsapp) !== digits(maskPhone(account.whatsapp)) || email.trim().toLowerCase() !== account.email;

  const form = useApiForm({
    schema: schemaFor(opensAccount),
    rename: { city_id: 'city' },
    defaultValues: { name: account.name, whatsapp: maskPhone(account.whatsapp), email: account.email, city: account.city, password: '' },
    submit: async (values) => {
      const { name, whatsapp, email, city, password } = values;
      const renamed = name.trim() !== account.name;
      if (!(await reopen.ask(renamed))) return;
      const contact = opensAccount(values) ? { whatsapp, email, password } : {};
      keep(await change('PATCH', 'account', { ...(renamed && { name }), city_id: city?.id, ...contact }));
      say('Alteração salva');
      router.push(back.href);
    },
  });
  const { register, control, errorOf } = form;
  const [whatsapp, email] = useWatch({ control, name: ['whatsapp', 'email'] });

  return (
    <StepFrame title="Sua conta" back={back} dirty={form.formState.isDirty && !form.busy}>
      <form method="post" onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
        <ErrorSummary summary={form.summary} />
        <Field name="name" label="Nome completo" hint="Como está no seu documento." error={errorOf('name')}>
          <TextInput autoComplete="name" autoCapitalize="words" maxLength={120} {...register('name')} />
        </Field>
        <Field name="whatsapp" label="Seu WhatsApp com DDD" hint="É por ele que a equipe fala com você." error={errorOf('whatsapp')}>
          <TextInput type="tel" inputMode="tel" autoComplete="tel" prefix="+55" mask={maskPhone} {...register('whatsapp')} />
        </Field>
        <Field name="email" label="E-mail" hint="Serve para entrar na sua conta." error={errorOf('email')}>
          <TextInput type="email" inputMode="email" autoComplete="email" autoCapitalize="none" {...register('email')} />
        </Field>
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
        {opensAccount({ whatsapp, email }) && (
          <Field
            name="password"
            label="Sua senha atual"
            hint="Pedimos porque o WhatsApp e o e-mail abrem a sua conta."
            error={errorOf('password')}
          >
            <PasswordInput autoComplete="current-password" {...register('password')} />
          </Field>
        )}
        {Boolean(form.failure) && <ErrorNotice error={form.failure} />}
        <Button type="submit" busy={form.busy} busyLabel="Salvando" className="w-full sm:w-auto sm:self-start">
          Salvar alteração
        </Button>
      </form>
      {reopen.dialog}
    </StepFrame>
  );
}
