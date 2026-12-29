'use client';

import { Controller, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { isEmail, isMobile, isValidCpf } from '@/lib/checks';
import { digits, maskCpf, maskPhone } from '@/lib/masks';
import { filled } from '@/lib/rules';
import { Choice } from '@/ui/choice';
import { Field, TextInput } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { PIX_LABEL, type Registration } from '../codes';
import { StepForm, draftKey, useSaveStep, type StepProps } from '../step-frame';

type PixType = keyof typeof PIX_LABEL;
const RANDOM = /^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}$/i;
const KEY: Record<PixType, { valid: (value: string) => boolean; message: string }> = {
  cpf: { valid: isValidCpf, message: 'Confira a chave. Ela precisa ser um CPF, com 11 números.' },
  phone: { valid: isMobile, message: 'Confira a chave. Ela precisa ser um celular com DDD.' },
  email: { valid: isEmail, message: 'Confira a chave. Ela precisa ser um e-mail completo.' },
  random: { valid: (value) => RANDOM.test(value.trim()), message: 'Confira a chave aleatória. Copie no aplicativo do banco e cole aqui.' },
};
const INPUT: Record<PixType, { label: string; inputMode: 'numeric' | 'tel' | 'email' | 'text'; mask?: (value: string) => string }> = {
  cpf: { label: 'CPF da chave', inputMode: 'numeric', mask: maskCpf },
  phone: { label: 'Celular da chave', inputMode: 'tel', mask: maskPhone },
  email: { label: 'E-mail da chave', inputMode: 'email' },
  random: { label: 'Chave aleatória', inputMode: 'text' },
};

const PHONE = 'Confira o telefone. Ele precisa ter DDD.';
const schemaFor = (ownWhatsapp: string) =>
  z
    .object({
      pix_key_type: z.enum(['cpf', 'phone', 'email', 'random']),
      pix_key: z.string(),
      emergency_name: filled('Digite o nome de quem devemos chamar.', 2),
      emergency_phone: z.string().superRefine((value, context) => {
        const numbers = digits(maskPhone(value));
        if (!/^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(numbers)) context.addIssue({ code: 'custom', message: PHONE });
        else if (`55${numbers}` === ownWhatsapp)
          context.addIssue({ code: 'custom', message: 'Este é o seu número. Coloque o telefone de outra pessoa.' });
      }),
    })
    .superRefine(({ pix_key_type, pix_key }, context) => {
      const { valid, message } = KEY[pix_key_type];
      if (!valid(pix_key)) context.addIssue({ code: 'custom', path: ['pix_key'], message });
    });

/** O que já sabemos da pessoa vira sugestão de chave. Só a aleatória precisa ser colada. */
const suggested = (type: PixType, { personal, account }: Registration): string =>
  ({ cpf: maskCpf(personal?.cpf ?? ''), phone: maskPhone(account.whatsapp), email: account.email, random: '' })[type];
const shown = (type: PixType, key: string) => INPUT[type].mask?.(key) ?? key;

export function PayoutStep(props: StepProps) {
  const { registration } = props;
  const saved = registration.payout;
  const { save, dialog } = useSaveStep('payout', props);
  const form = useApiForm({
    draft: draftKey('payout', registration),
    schema: schemaFor(registration.account.whatsapp),
    defaultValues: {
      pix_key_type: saved?.pix_key_type ?? 'cpf',
      pix_key: saved ? shown(saved.pix_key_type, saved.pix_key) : suggested('cpf', registration),
      emergency_name: saved?.emergency_name ?? '',
      emergency_phone: maskPhone(saved?.emergency_phone ?? ''),
    },
    submit: (values) => save('payout', values, false),
  });
  const { register, control, errorOf } = form;
  const type = useWatch({ control, name: 'pix_key_type' });

  return (
    <StepForm step="payout" title="Pix e emergência" form={form} dialog={dialog} {...props}>
      <h2 className="type-heading">Pix</h2>
      <Field group name="pix_key_type" label="Qual é a sua chave Pix?" hint="Precisa estar no seu nome." error={errorOf('pix_key_type')}>
        <Controller
          control={control}
          name="pix_key_type"
          render={({ field }) => (
            <Choice
              name="pix_key_type"
              options={(Object.entries(PIX_LABEL) as [PixType, string][]).map(([value, label]) => ({ value, label }))}
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
                const back = saved?.pix_key_type === next ? shown(next, saved.pix_key) : suggested(next, registration);
                form.setValue('pix_key', back, { shouldDirty: true });
                form.clearErrors('pix_key');
              }}
            />
          )}
        />
      </Field>
      <Field name="pix_key" label={INPUT[type].label} error={errorOf('pix_key')}>
        <TextInput
          key={type}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode={INPUT[type].inputMode}
          mask={INPUT[type].mask}
          {...register('pix_key')}
        />
      </Field>

      <div className="mt-6">
        <h2 className="type-heading">Contato de emergência</h2>
        <p className="mt-1 text-ink-2">Alguém para avisar se acontecer algo com você na rua. Só usamos em caso de emergência.</p>
      </div>
      <Field name="emergency_name" label="Nome" error={errorOf('emergency_name')}>
        <TextInput autoComplete="off" autoCapitalize="words" maxLength={80} {...register('emergency_name')} />
      </Field>
      <Field name="emergency_phone" label="Telefone com DDD" error={errorOf('emergency_phone')}>
        <TextInput type="tel" inputMode="tel" autoComplete="off" mask={maskPhone} {...register('emergency_phone')} />
      </Field>
    </StepForm>
  );
}
