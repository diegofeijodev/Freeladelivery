'use client';

import clsx from 'clsx';
import { Controller, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { signupWhatsapp } from '@/features/account/signup-draft';
import { CheckBox } from '@/ui/choice';
import { Field } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { CashRegisterIcon, CookingPotIcon, MotorcycleIcon, PackageIcon } from '@/ui/icons';
import { FUNCTION_LABEL, JOB_FUNCTIONS } from '../codes';
import { StepForm, draftKey, useSaveStep, type StepProps } from '../step-frame';

const OPTIONS = {
  courier: { Icon: MotorcycleIcon, text: 'Leva o pedido até o cliente' },
  helper: { Icon: CookingPotIcon, text: 'Ajuda na cozinha e na entrega' },
  cashier: { Icon: CashRegisterIcon, text: 'Recebe e fecha os pedidos' },
  packer: { Icon: PackageIcon, text: 'Confere, embala e despacha' },
};
const schema = z.object({ functions: z.array(z.enum(JOB_FUNCTIONS)).min(1, 'Escolha pelo menos uma função.') });

export function GatherList({ courier }: { courier: boolean }) {
  return (
    <div className="rounded-md bg-fill p-4">
      <p className="font-semibold">Separe para as próximas etapas</p>
      <p className="mt-1">
        {courier
          ? 'CNH, documento da moto (CRLV), chave Pix e o telefone de alguém para emergência.'
          : 'Chave Pix e o telefone de alguém para emergência.'}
      </p>
    </div>
  );
}

export function FunctionsStep(props: StepProps) {
  const { registration, origin } = props;
  const { save, dialog } = useSaveStep('functions', props);
  // Quem começou pela página inicial veio pelo convite para motoboy.
  const saved = registration.functions;
  const form = useApiForm({
    draft: draftKey('functions', registration),
    schema,
    defaultValues: { functions: saved.length === 0 && signupWhatsapp() ? ['courier'] : saved },
    submit: ({ functions }) => save('functions', { functions }),
  });
  const courier = useWatch({ control: form.control, name: 'functions' }).includes('courier');
  const gather = origin === 'cadastro' && <GatherList courier={courier} />;
  return (
    <StepForm step="functions" title="O que você faz?" form={form} dialog={dialog} aside={gather} {...props}>
      <Field
        group
        name="functions"
        label={<span className="font-normal text-ink-2">Pode marcar mais de uma.</span>}
        error={form.errorOf('functions')}
      >
        <Controller
          control={form.control}
          name="functions"
          render={({ field }) => (
            <ul className="overflow-hidden rounded-md border-[1.5px] border-line-field">
              {JOB_FUNCTIONS.map((code, i) => {
                const { Icon, text } = OPTIONS[code];
                const on = field.value.includes(code);
                return (
                  <li key={code}>
                    <label
                      className={clsx(
                        'flex min-h-18 cursor-pointer items-center gap-4 px-4 py-3 has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-(--focus)',
                        on ? 'bg-brand' : 'active:bg-fill',
                        i > 0 && 'border-t border-line',
                      )}
                    >
                      <Icon size={28} weight={on ? 'fill' : 'regular'} className="shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{FUNCTION_LABEL[code]}</span>
                        <span className="block text-small">{text}</span>
                      </span>
                      <CheckBox
                        className="outline-none"
                        checked={on}
                        onChange={() => field.onChange(JOB_FUNCTIONS.filter((c) => (c === code ? !on : field.value.includes(c))))}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        />
      </Field>
      {gather && <div className="lg:hidden">{gather}</div>}
    </StepForm>
  );
}
