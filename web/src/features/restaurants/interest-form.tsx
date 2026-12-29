'use client';

import { useEffect, useRef, useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { CityInput } from '@/features/places/city-input';
import { cityLabel } from '@/features/places/city';
import { FUNCTION_LABEL, JOB_FUNCTIONS, WEEKDAYS, WEEKDAY_LABEL, WEEKDAY_SHORT } from '@/features/registration/codes';
import { apiVoid } from '@/lib/api';
import { maskCnpj, maskPhone } from '@/lib/masks';
import { cityRule, cnpjRule, emailRule, filled, phoneRule } from '@/lib/rules';
import { Button, TextButton, TextLink } from '@/ui/button';
import { MultiChoice, Stepper } from '@/ui/choice';
import { ErrorNotice } from '@/ui/feedback';
import { Field, TextInput, fieldId } from '@/ui/field';
import { ErrorSummary, useApiForm } from '@/ui/form';

const COURIERS = 'Diga quantos motoboys por dia.';
const schema = z
  .object({
    restaurant_name: filled('Digite o nome do restaurante.', 2),
    city: cityRule,
    contact_name: filled('Digite seu nome.', 2),
    whatsapp: phoneRule,
    email: emailRule,
    cnpj: cnpjRule,
    functions: z.array(z.enum(JOB_FUNCTIONS)).min(1, 'Escolha pelo menos uma função.'),
    couriers_per_day: z.number().max(1000, COURIERS),
    busy_days: z.array(z.enum(WEEKDAYS)).min(1, 'Marque pelo menos um dia.'),
    website: z.string(),
  })
  .superRefine(({ functions, couriers_per_day }, context) => {
    if (functions.includes('courier') && couriers_per_day < 1) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['couriers_per_day'], message: COURIERS });
    }
  });
type Values = z.infer<typeof schema>;

export function InterestForm() {
  const [sent, setSent] = useState<Values | null>(null);
  return sent ? <Received values={sent} onAgain={() => setSent(null)} /> : <Form onSent={setSent} />;
}

function Received({ values, onAgain }: { values: Values; onAgain: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <div role="status">
      <h3 ref={title} tabIndex={-1} className="type-heading">
        Contato recebido
      </h3>
      <p className="mt-3 mb-6 max-w-[34rem]">
        Anotamos o {values.restaurant_name.trim()}
        {values.city && `, em ${cityLabel(values.city)}`}. A equipe fala com você pelo número{' '}
        <span className="whitespace-nowrap">{maskPhone(values.whatsapp)}</span>.
      </p>
      <TextButton onClick={onAgain}>Enviar outro restaurante</TextButton>
    </div>
  );
}

function Form({ onSent }: { onSent: (values: Values) => void }) {
  const form = useApiForm({
    schema,
    rename: { city_id: 'city' },
    defaultValues: {
      restaurant_name: '',
      city: null,
      contact_name: '',
      whatsapp: '',
      email: '',
      cnpj: '',
      functions: ['courier'],
      couriers_per_day: 1,
      busy_days: [],
      website: '',
    },
    submit: async (values) => {
      const { city, couriers_per_day, ...rest } = values;
      const couriers = rest.functions.includes('courier') ? couriers_per_day : 0;
      await apiVoid('/v1/restaurant-interests', { method: 'POST', body: { ...rest, city_id: city?.id, couriers_per_day: couriers } });
      onSent(values);
    },
  });
  const { register, control, errorOf } = form;
  const needsCourier = useWatch({ control, name: 'functions' }).includes('courier');

  return (
    <form method="post" onSubmit={form.onSubmit} noValidate className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
      <div className="empty:hidden sm:col-span-2">
        <ErrorSummary summary={form.summary} />
      </div>
      <Field name="restaurant_name" label="Nome do restaurante" error={errorOf('restaurant_name')}>
        <TextInput autoComplete="organization" autoCapitalize="words" {...register('restaurant_name')} />
      </Field>
      <Field name="city" label="Cidade" error={errorOf('city')}>
        <Controller
          control={control}
          name="city"
          render={({ field }) => <CityInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} />}
        />
      </Field>
      <Field name="contact_name" label="Seu nome" error={errorOf('contact_name')}>
        <TextInput autoComplete="name" autoCapitalize="words" {...register('contact_name')} />
      </Field>
      <Field name="whatsapp" label="WhatsApp ou telefone" hint="Com DDD. Pode ser fixo." error={errorOf('whatsapp')}>
        <TextInput type="tel" inputMode="tel" autoComplete="tel" prefix="+55" mask={maskPhone} {...register('whatsapp')} />
      </Field>
      <Field name="email" label="E-mail" error={errorOf('email')}>
        <TextInput type="email" inputMode="email" autoComplete="email" autoCapitalize="none" {...register('email')} />
      </Field>
      <Field name="cnpj" label="CNPJ" error={errorOf('cnpj')}>
        <TextInput autoComplete="off" autoCapitalize="characters" spellCheck={false} mask={maskCnpj} {...register('cnpj')} />
      </Field>
      <Field group name="functions" label="De quem você precisa?" error={errorOf('functions')} className="sm:col-span-2">
        <Controller
          control={control}
          name="functions"
          render={({ field }) => (
            <MultiChoice
              options={JOB_FUNCTIONS.map((value) => ({ value, label: FUNCTION_LABEL[value] }))}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </Field>
      {needsCourier && (
        <Field
          name="couriers_per_day"
          label="Quantos motoboys em um dia cheio?"
          error={errorOf('couriers_per_day')}
          className="sm:col-span-2"
        >
          <Controller
            control={control}
            name="couriers_per_day"
            render={({ field }) => (
              <Stepper
                id={fieldId('couriers_per_day')}
                label="Motoboys em um dia cheio"
                value={field.value}
                onChange={field.onChange}
                max={1000}
              />
            )}
          />
        </Field>
      )}
      <Field group name="busy_days" label="Quais dias têm mais movimento?" error={errorOf('busy_days')} className="sm:col-span-2">
        <Controller
          control={control}
          name="busy_days"
          render={({ field }) => (
            <MultiChoice
              options={WEEKDAYS.map((value) => ({ value, label: WEEKDAY_SHORT[value], full: WEEKDAY_LABEL[value] }))}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </Field>
      {/* Só robô preenche. A API recebe e descarta. */}
      <div aria-hidden className="absolute -left-[999rem]">
        <input tabIndex={-1} autoComplete="off" {...register('website')} />
      </div>
      <div className="flex flex-col gap-4 sm:col-span-2">
        {form.failure && <ErrorNotice error={form.failure} />}
        <Button type="submit" busy={form.busy} busyLabel="Enviando" className="w-full sm:w-auto sm:self-start">
          Enviar meu contato
        </Button>
        <p className="text-small text-ink-2">
          Usamos estes dados só para falar com você. Veja a{' '}
          <TextLink href="/privacidade" className="text-ink">
            política de privacidade
          </TextLink>
          .
        </p>
      </div>
    </form>
  );
}
