'use client';

import type { ReactNode } from 'react';
import { Controller, useWatch, type Path } from 'react-hook-form';
import { z } from 'zod';
import { fullYears, isPlate } from '@/lib/checks';
import { addYears, today } from '@/lib/dates';
import { dateToIso, digits, isoToDate, maskDate, maskPlate } from '@/lib/masks';
import { choiceRule, dateRule, filled } from '@/lib/rules';
import { Choice } from '@/ui/choice';
import { Field, TextInput } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { CNH_WITHOUT_A, CNH_WITH_A, COURSE_LABEL, EAR_LABEL, OWNERSHIP_LABEL, PLATE_USE_LABEL, hasCategoryA } from '../codes';
import { PlateDrawing } from '../plate';
import { CourierRequirements } from '../requirements';
import { StepForm, draftKey, useSaveStep, type StepProps } from '../step-frame';

const NO_A = 'without_a';
const EXPIRY = 'Digite a validade como está na CNH, com dia, mês e ano.';
const FIRST_A = 'Digite a data em que você tirou a categoria A.';
const YEAR = 'Confira o ano da moto. Ele tem 4 números.';
const CATEGORY = 'Escolha a categoria que está na sua CNH.';

const schemaFor = (birth: string | null) =>
  z
    .object({
      cnh_number: z.string().superRefine((value, context) => {
        const count = digits(value).length;
        if (count === 0) context.addIssue({ code: 'custom', message: 'Digite o número de registro da CNH.' });
        else if (count !== 11) context.addIssue({ code: 'custom', message: 'Confira o número da CNH. Ele tem 11 números.' });
      }),
      cnh_category: choiceRule([...CNH_WITH_A, NO_A], CATEGORY),
      other_category: z.enum(CNH_WITHOUT_A).nullable(),
      cnh_expires_on: dateRule(EXPIRY, (iso) => (iso < '2000-01-01' || iso > addYears(today(), 11) ? EXPIRY : null)),
      category_a_since: z.string(),
      ear: choiceRule(['yes', 'no', 'unknown'], 'Diga se sua CNH tem a EAR. Se tiver dúvida, marque "Não sei".'),
      course_status: choiceRule(['approved', 'awaiting_exam', 'not_done'], 'Escolha como está o seu curso hoje.'),
      motorcycle: z.object({
        ownership: choiceRule(['own', 'rented', 'borrowed'], 'Diga de quem é a moto.'),
        owner_authorized: z.enum(['yes', 'no']).nullable(),
        model: filled('Digite a marca e o modelo, como Honda CG 160.', 2),
        year: z
          .string()
          .refine((value) => /^\d{4}$/.test(value) && Number(value) >= 1950 && Number(value) <= Number(today().slice(0, 4)) + 1, YEAR),
        plate: z.string().superRefine((value, context) => {
          if (!value) context.addIssue({ code: 'custom', message: 'Digite a placa da moto.' });
          else if (!isPlate(value)) context.addIssue({ code: 'custom', message: 'Confira a placa. Ela é como ABC1234 ou ABC1D23.' });
        }),
        plate_use: choiceRule(['private', 'commercial', 'unknown'], 'Diga se a placa é particular ou de aluguel.'),
      }),
    })
    .superRefine(({ cnh_category, other_category, category_a_since, motorcycle }, context) => {
      const issue = (path: string[], message: string) => context.addIssue({ code: 'custom', path, message });
      if (cnh_category === NO_A && !other_category) issue(['other_category'], CATEGORY);
      if (cnh_category !== NO_A) {
        const since = dateToIso(category_a_since);
        if (!since) issue(['category_a_since'], FIRST_A);
        else if (since > today()) issue(['category_a_since'], 'Esta data ainda não chegou. Confira o ano.');
        else if (birth && fullYears(birth, since) < 18)
          issue(['category_a_since'], 'Nesta data você ainda não tinha 18 anos. Confira o ano.');
      }
      if (motorcycle.ownership && motorcycle.ownership !== 'own' && !motorcycle.owner_authorized) {
        issue(['motorcycle', 'owner_authorized'], 'Diga se o dono autorizou o uso para entregas.');
      }
    });

const optionsOf = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));
const plain = <T extends string>(values: readonly T[]) => values.map((value) => ({ value, label: value }));

/** Pergunta que nasce da resposta de cima. A linha mostra de quem ela é filha. */
const Branch = ({ children }: { children: ReactNode }) => (
  <div className="relative ml-3 pl-6 before:absolute before:top-0 before:left-0 before:h-3 before:w-4 before:rounded-bl-sm before:border-b-2 before:border-l-2 before:border-ink">
    {children}
  </div>
);

export function LicenseStep(props: StepProps) {
  const { registration, origin } = props;
  const saved = registration.license;
  const moto = saved?.motorcycle;
  const { save, dialog } = useSaveStep('license', props);
  const withA = !saved || hasCategoryA(saved.cnh_category);
  const form = useApiForm({
    draft: draftKey('license', registration),
    schema: schemaFor(registration.personal?.birth_date ?? null),
    defaultValues: {
      cnh_number: saved?.cnh_number ?? '',
      cnh_category: !saved ? null : withA ? (saved.cnh_category as (typeof CNH_WITH_A)[number]) : NO_A,
      other_category: withA ? null : (saved.cnh_category as (typeof CNH_WITHOUT_A)[number]),
      cnh_expires_on: isoToDate(saved?.cnh_expires_on),
      category_a_since: isoToDate(saved?.category_a_since),
      ear: saved?.ear ?? null,
      course_status: saved?.course_status ?? null,
      motorcycle: {
        ownership: moto?.ownership ?? null,
        owner_authorized: moto?.owner_authorized == null ? null : moto.owner_authorized ? 'yes' : 'no',
        model: moto?.model ?? '',
        year: moto ? String(moto.year) : '',
        plate: moto?.plate ?? '',
        plate_use: moto?.plate_use ?? null,
      },
    },
    submit: ({ other_category, motorcycle, ...license }) => {
      const category = license.cnh_category === NO_A ? other_category : license.cnh_category;
      return save('license', {
        ...license,
        cnh_category: category,
        cnh_expires_on: dateToIso(license.cnh_expires_on),
        category_a_since: category && hasCategoryA(category) ? dateToIso(license.category_a_since) : null,
        motorcycle: {
          ...motorcycle,
          year: Number(motorcycle.year),
          owner_authorized: motorcycle.ownership === 'own' ? null : motorcycle.owner_authorized === 'yes',
        },
      });
    },
  });
  const { register, control, errorOf } = form;
  const { cnh_category, cnh_expires_on, category_a_since, ear, course_status, motorcycle } = useWatch({ control });
  const expires = dateToIso(cnh_expires_on ?? '');
  const since = dateToIso(category_a_since ?? '');
  const since2 = since && since <= today() && addYears(since, 2) > today() ? addYears(since, 2) : null;

  const choice = <T extends string>(
    name: Path<z.input<ReturnType<typeof schemaFor>>>,
    options: { value: T; label: string }[],
    stacked = false,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Choice
          name={name}
          options={options}
          value={field.value as T | null}
          onChange={field.onChange}
          onBlur={field.onBlur}
          stacked={stacked}
        />
      )}
    />
  );
  const plate = <PlateDrawing plate={motorcycle?.plate ?? ''} commercial={motorcycle?.plate_use === 'commercial'} />;

  const requirements = origin === 'cadastro' && <CourierRequirements />;

  return (
    <StepForm step="license" title="Sua CNH e sua moto" form={form} dialog={dialog} aside={requirements} {...props}>
      {requirements && <div className="lg:hidden">{requirements}</div>}
      <h2 className="type-heading">CNH</h2>
      <Field name="cnh_number" label="Número da CNH" hint="É o número de registro. Tem 11 números." error={errorOf('cnh_number')}>
        <TextInput
          inputMode="numeric"
          autoComplete="off"
          maxLength={14}
          mask={(value) => digits(value).slice(0, 11)}
          {...register('cnh_number')}
        />
      </Field>
      <Field
        group
        name="cnh_category"
        label="Categoria"
        error={errorOf('cnh_category')}
        note={cnh_category === NO_A && 'Pode continuar. Para ser aprovado como motoboy, você precisa da categoria A.'}
      >
        {choice('cnh_category', [...plain(CNH_WITH_A), { value: NO_A, label: 'Não tenho a categoria A' }])}
      </Field>
      {cnh_category === NO_A && (
        <Branch>
          <Field group name="other_category" label="Qual está na sua CNH?" error={errorOf('other_category')}>
            {choice('other_category', plain(CNH_WITHOUT_A))}
          </Field>
        </Branch>
      )}
      <Field
        name="cnh_expires_on"
        label="Validade da CNH"
        hint="Se venceu há pouco, coloque a data que está nela. A equipe confere."
        error={errorOf('cnh_expires_on')}
        note={expires && expires < today() && expires >= '2000-01-01' && 'Pode continuar. A equipe confere a data no documento.'}
      >
        <TextInput inputMode="numeric" autoComplete="off" mask={maskDate} {...register('cnh_expires_on')} />
      </Field>
      {cnh_category !== NO_A && (
        <Field
          name="category_a_since"
          label="Data em que você tirou a categoria A"
          hint="Se você tirou carro antes, a data da moto é outra."
          error={errorOf('category_a_since')}
          note={since2 && `Pode continuar. Você completa os 2 anos em ${isoToDate(since2)}.`}
        >
          <TextInput inputMode="numeric" autoComplete="off" mask={maskDate} {...register('category_a_since')} />
        </Field>
      )}
      <Field
        group
        name="ear"
        label="Sua CNH tem a EAR?"
        hint={'EAR quer dizer "Exerce Atividade Remunerada". Fica nas observações da CNH.'}
        error={errorOf('ear')}
        note={ear && ear !== 'yes' && 'Pode continuar. No painel você vê como incluir a EAR.'}
      >
        {choice('ear', optionsOf(EAR_LABEL))}
      </Field>
      <Field
        group
        name="course_status"
        label="Curso de motofrete"
        hint="O curso vale quando você passa na prova do Detran."
        error={errorOf('course_status')}
        note={course_status && course_status !== 'approved' && 'Pode continuar. No painel você vê o que falta do curso.'}
      >
        {choice('course_status', optionsOf(COURSE_LABEL), true)}
      </Field>

      <h2 className="type-heading mt-6">Moto</h2>
      <Field group name="motorcycle.ownership" label="A moto é" error={errorOf('motorcycle.ownership')}>
        {choice('motorcycle.ownership', optionsOf(OWNERSHIP_LABEL))}
      </Field>
      {motorcycle?.ownership && motorcycle.ownership !== 'own' && (
        <Branch>
          <Field
            group
            name="motorcycle.owner_authorized"
            label="O dono autorizou usar a moto para entregas?"
            hint="A multa por irregularidade da moto vai para o dono dela."
            error={errorOf('motorcycle.owner_authorized')}
          >
            {choice('motorcycle.owner_authorized', [
              { value: 'yes', label: 'Sim' },
              { value: 'no', label: 'Não' },
            ])}
          </Field>
        </Branch>
      )}
      <Field name="motorcycle.model" label="Marca e modelo" hint="Como Honda CG 160." error={errorOf('motorcycle.model')}>
        <TextInput autoComplete="off" autoCapitalize="words" maxLength={60} {...register('motorcycle.model')} />
      </Field>
      <Field name="motorcycle.year" label="Ano da moto" error={errorOf('motorcycle.year')}>
        <div className="max-w-40">
          <TextInput inputMode="numeric" autoComplete="off" mask={(value) => digits(value).slice(0, 4)} {...register('motorcycle.year')} />
        </div>
      </Field>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Field
          name="motorcycle.plate"
          label="Placa"
          hint="Sem traço. Vale a antiga e a nova."
          error={errorOf('motorcycle.plate')}
          className="flex-1"
        >
          <TextInput autoComplete="off" autoCapitalize="characters" spellCheck={false} mask={maskPlate} {...register('motorcycle.plate')} />
        </Field>
        <div className="max-sm:self-center">{plate}</div>
      </div>
      <Field
        group
        name="motorcycle.plate_use"
        label="A placa é"
        hint="Na placa atual, a de aluguel tem letras vermelhas."
        error={errorOf('motorcycle.plate_use')}
      >
        {choice('motorcycle.plate_use', optionsOf(PLATE_USE_LABEL))}
      </Field>
    </StepForm>
  );
}
