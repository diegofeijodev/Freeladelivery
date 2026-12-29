'use client';

import { useQuery } from '@tanstack/react-query';
import { Controller, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { fetchPricing } from '@/features/pricing/shift';
import { CheckBox, Choice } from '@/ui/choice';
import { Field, useField } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { PERIODS, PERIOD_LABEL, WEEKDAYS, WEEKDAY_LABEL, WEEKDAY_SHORT, isCourier } from '../codes';
import { StepForm, draftKey, useSaveStep, type StepProps } from '../step-frame';

const schemaFor = (courier: boolean) =>
  z
    .object({ slots: z.array(z.string()).min(1, 'Marque pelo menos um horário em que você pode.'), radius_km: z.string().nullable() })
    .superRefine(({ radius_km }, context) => {
      if (courier && !radius_km)
        context.addIssue({ code: 'custom', path: ['radius_km'], message: 'Escolha até que distância você aceita entregar.' });
    });

export function AvailabilityStep(props: StepProps) {
  const { registration } = props;
  const courier = isCourier(registration);
  const saved = registration.availability;
  const { save, dialog } = useSaveStep('availability', props);
  const pricing = useQuery({ queryKey: ['pricing'], queryFn: fetchPricing, staleTime: Infinity, enabled: courier });
  const form = useApiForm({
    draft: draftKey('availability', registration),
    schema: schemaFor(courier),
    defaultValues: { slots: saved?.slots ?? [], radius_km: saved?.radius_km ? String(saved.radius_km) : null },
    submit: ({ slots, radius_km }) => save('availability', { slots, radius_km: courier ? Number(radius_km) : null }, false),
  });
  const chosen = useWatch({ control: form.control, name: 'radius_km' });
  // Distância que a equipe tirou da tabela continua aparecendo para quem já tinha escolhido.
  const distances = [
    ...new Set([...(pricing.data?.bands.map((band) => band.max_km) ?? [4, 7, 10]), ...(chosen ? [Number(chosen)] : [])]),
  ].sort((a, b) => a - b);

  return (
    <StepForm
      step="availability"
      title="Em que horários você pode?"
      intro="É só para a equipe saber. Você não fica obrigado a nada."
      form={form}
      dialog={dialog}
      {...props}
    >
      <Field group name="slots" label={<span className="sr-only">Horários</span>} error={form.errorOf('slots')}>
        <Controller
          control={form.control}
          name="slots"
          render={({ field }) => <WeekGrid value={field.value} onChange={field.onChange} />}
        />
      </Field>
      {courier && (
        <Field
          group
          name="radius_km"
          label="Até que distância você aceita entregar?"
          hint="Contada do restaurante até o cliente."
          error={form.errorOf('radius_km')}
        >
          <Controller
            control={form.control}
            name="radius_km"
            render={({ field }) => (
              <Choice
                name="radius_km"
                options={distances.map((km) => ({ value: String(km), label: `Até ${km}\u00a0km` }))}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>
      )}
    </StepForm>
  );
}

const CELL = 'flex h-12 cursor-pointer items-center justify-center active:bg-fill';

/** Sete dias por quatro turnos. A célula inteira é tocável; "Todos" marca ou limpa a coluna. */
function WeekGrid({ value, onChange }: { value: string[]; onChange: (slots: string[]) => void }) {
  const { invalid } = useField();
  const all = WEEKDAYS.flatMap((day) => PERIODS.map((period) => `${day}_${period}`));
  const set = (slots: string[], on: boolean) => onChange(all.filter((slot) => (slots.includes(slot) ? on : value.includes(slot))));
  return (
    <table className="w-full table-fixed border-collapse">
      <colgroup>
        <col className="w-11" />
      </colgroup>
      <thead>
        <tr>
          <td />
          {PERIODS.map((period) => (
            <th key={period} scope="col" className="pb-1 text-center text-small font-semibold max-[22.5rem]:text-[0.8125rem]">
              {PERIOD_LABEL[period]}
            </th>
          ))}
        </tr>
        <tr className="border-b border-line-field">
          <th scope="row" className="text-left text-small font-normal">
            Todos
          </th>
          {PERIODS.map((period) => {
            const column = WEEKDAYS.map((day) => `${day}_${period}`);
            const on = column.every((slot) => value.includes(slot));
            return (
              <td key={period} className="p-0">
                <label className={CELL}>
                  <CheckBox
                    checked={on}
                    aria-label={`todos os dias, ${PERIOD_LABEL[period].toLowerCase()}`}
                    onChange={() => set(column, !on)}
                  />
                </label>
              </td>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {WEEKDAYS.map((day) => (
          <tr key={day} className="border-b border-line last:border-0">
            <th scope="row" className="text-left font-semibold">
              {WEEKDAY_SHORT[day]}
            </th>
            {PERIODS.map((period) => {
              const slot = `${day}_${period}`;
              const on = value.includes(slot);
              return (
                <td key={slot} className="p-0">
                  <label className={CELL}>
                    <CheckBox
                      checked={on}
                      invalid={invalid && !on}
                      aria-label={`${WEEKDAY_LABEL[day]}, ${PERIOD_LABEL[period].toLowerCase()}`}
                      onChange={() => set([slot], !on)}
                    />
                  </label>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
