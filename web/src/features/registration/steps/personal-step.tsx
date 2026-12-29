'use client';

import { useWatch } from 'react-hook-form';
import { z } from 'zod';
import { fullYears } from '@/lib/checks';
import { today } from '@/lib/dates';
import { dateToIso, digits, isoToDate, maskCpf, maskDate } from '@/lib/masks';
import { cpfRule, dateRule } from '@/lib/rules';
import { Field, TextInput } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { isCourier } from '../codes';
import { StepForm, draftKey, useSaveStep, type StepProps } from '../step-frame';

const BIRTH_INVALID = 'Digite dia, mês e ano do nascimento, como 05/03/1995.';

const schema = z.object({
  cpf: cpfRule,
  birth_date: dateRule(BIRTH_INVALID, (iso) => {
    const age = fullYears(iso, today());
    if (age < 0 || age > 100) return BIRTH_INVALID;
    return age < 18 ? 'O cadastro é para quem tem 18 anos ou mais.' : null;
  }),
});

export function PersonalStep(props: StepProps) {
  const { registration } = props;
  const { account, personal: saved } = registration;
  const { save, dialog } = useSaveStep('personal', props);
  const form = useApiForm({
    draft: draftKey('personal', registration),
    schema,
    defaultValues: { cpf: maskCpf(account.cpf ?? ''), birth_date: isoToDate(saved?.birth_date) },
    submit: ({ cpf, birth_date }) => {
      const birth = dateToIso(birth_date);
      return save('personal', { cpf, birth_date: birth }, digits(cpf) !== saved?.cpf || birth !== saved?.birth_date);
    },
  });
  const { register, control, errorOf } = form;
  const birth = dateToIso(useWatch({ control, name: 'birth_date' }));
  const age = birth ? fullYears(birth, today()) : null;
  const young = isCourier(registration) && age !== null && age >= 18 && age < 21;

  return (
    <StepForm step="personal" title="Seus dados" form={form} dialog={dialog} {...props}>
      <Field name="cpf" label="CPF" hint="Usamos para conferir seus documentos." error={errorOf('cpf')}>
        <TextInput inputMode="numeric" autoComplete="off" mask={maskCpf} {...register('cpf')} />
      </Field>
      <Field
        name="birth_date"
        label="Data de nascimento"
        hint="Dia, mês e ano, como 05/03/1995."
        error={errorOf('birth_date')}
        note={young && 'Pode continuar. Para ser aprovado como motoboy, a lei pede 21 anos.'}
      >
        <TextInput inputMode="numeric" autoComplete="off" mask={maskDate} {...register('birth_date')} />
      </Field>
    </StepForm>
  );
}
