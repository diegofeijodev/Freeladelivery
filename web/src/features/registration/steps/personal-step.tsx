'use client';

import { useEffect, useRef } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { CityInput } from '@/features/places/city-input';
import { cityLabel, citySchema } from '@/features/places/city';
import { ApiError, api } from '@/lib/api';
import { fullYears } from '@/lib/checks';
import { today } from '@/lib/dates';
import { dateToIso, digits, isoToDate, maskCep, maskCpf, maskDate } from '@/lib/masks';
import { CEP_SHORT, cityRule, cpfRule, dateRule, filled } from '@/lib/rules';
import { draftOf, dropDraft } from '@/ui/drafts';
import { Field, Note, Optional, TextInput, fieldId } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { CircleNotchIcon } from '@/ui/icons';
import { StepForm, draftKey, useSaveStep, type StepProps } from '../step-frame';
import { isCourier } from '../codes';

const BIRTH_INVALID = 'Digite dia, mês e ano do nascimento, como 05/03/1995.';
const CEP_NOT_FOUND = 'Não achamos este CEP. Confira os números.';

/** `empty` esconde o endereço; `down` deixa escrever tudo à mão, até a cidade. */
type Lookup = 'empty' | 'searching' | 'not_found' | 'found' | 'partial' | 'down';
const cepWire = z.object({ street: z.string().nullable(), district: z.string().nullable(), city: citySchema.nullable() });

const schema = z
  .object({
    cpf: cpfRule,
    birth_date: dateRule(BIRTH_INVALID, (iso) => {
      const age = fullYears(iso, today());
      if (age < 0 || age > 100) return BIRTH_INVALID;
      return age < 18 ? 'O cadastro é para quem tem 18 anos ou mais.' : null;
    }),
    address: z.object({
      cep: z.string(),
      lookup: z.custom<Lookup>(),
      city: z.any().transform((value) => value as z.infer<typeof cityRule>),
      street: z.string(),
      number: z.string(),
      complement: z.string(),
      district: z.string(),
    }),
  })
  .superRefine(({ address }, context) => {
    const issue = (name: string, message: string) => context.addIssue({ code: z.ZodIssueCode.custom, path: ['address', name], message });
    if (digits(address.cep).length !== 8) return issue('cep', CEP_SHORT);
    if (address.lookup === 'not_found') return issue('cep', CEP_NOT_FOUND);
    if (address.lookup === 'searching') return issue('cep', 'Ainda procurando o endereço. Espere um instante.');
    const rules = {
      city: cityRule,
      street: filled('Digite a rua.', 2),
      number: filled('Digite o número. Se não tiver, escreva S/N.'),
      district: filled('Digite o bairro.', 2),
    };
    for (const [name, rule] of Object.entries(rules)) {
      const result = rule.safeParse(address[name as keyof typeof rules]);
      if (!result.success) issue(name, result.error.issues[0]?.message ?? '');
    }
  });

export function PersonalStep(props: StepProps) {
  const { registration } = props;
  const { account, personal: saved } = registration;
  const { save, dialog } = useSaveStep('personal', props);
  const draft = draftKey('personal', registration);
  const form = useApiForm({
    draft,
    schema,
    rename: { 'address.city_id': 'address.city' },
    defaultValues: {
      cpf: maskCpf(account.cpf ?? ''),
      birth_date: isoToDate(saved?.birth_date),
      address: {
        cep: maskCep(account.cep ?? ''),
        lookup: saved ? 'found' : 'empty',
        city: saved?.address.city ?? null,
        street: saved?.address.street ?? '',
        number: saved?.address.number ?? '',
        complement: saved?.address.complement ?? '',
        district: saved?.address.district ?? '',
      },
    },
    submit: ({ cpf, birth_date, address }) => {
      const { cep, street, number, complement, district } = address;
      const birth = dateToIso(birth_date);
      const identityChanged = digits(cpf) !== saved?.cpf || birth !== saved?.birth_date;
      return save(
        'personal',
        { cpf, birth_date: birth, address: { cep, street, number, complement, district, city_id: address.city?.id } },
        identityChanged,
      );
    },
  });
  const { register, control, setValue, getValues, resetField, clearErrors, errorOf } = form;
  const { lookup, city, cep } = useWatch({ control, name: 'address' });
  const birth = dateToIso(useWatch({ control, name: 'birth_date' }));
  const young = isCourier(registration) && birth !== null && fullYears(birth, today()) >= 18 && fullYears(birth, today()) < 21;

  const searched = useRef(saved?.address.cep ?? '');
  /** De qual CEP é o endereço que está nos campos. */
  const owner = useRef('');
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);

  const find = async (typed: string, fromTyping = false) => {
    const code = digits(typed);
    if (code === searched.current) return;
    request.current?.abort();
    searched.current = code;
    const set = (next: Lookup) => {
      setValue('address.lookup', next);
      // Quem saiu do campo durante a busca ficou com o erro "Ainda procurando". Com a resposta, ele não vale mais.
      if (next !== 'searching') clearErrors('address.cep');
    };
    if (code.length !== 8) return set('empty');
    const abort = new AbortController();
    request.current = abort;
    set('searching');
    // CEP de outra casa: nada do endereço antigo pode sobrar, nem o número, nem se a busca não responder.
    if (code !== owner.current) {
      for (const name of ['street', 'number', 'complement', 'district'] as const) setValue(`address.${name}`, '');
      setValue('address.city', null);
    }
    owner.current = code;
    try {
      const found = await api(`/v1/cep/${code}`, cepWire, { signal: abort.signal });
      if (abort.signal.aborted) return;
      setValue('address.street', found.street ?? '');
      setValue('address.district', found.district ?? '');
      setValue('address.city', found.city);
      set(!found.city ? 'down' : found.street ? 'found' : 'partial');
      // Vai para o que falta digitar, mas só se a pessoa acabou de escrever o CEP e ainda está nele.
      if (fromTyping && document.activeElement?.id === fieldId('address.cep')) {
        const next = found.street ? 'address.number' : 'address.street';
        setTimeout(() => document.getElementById(fieldId(next))?.focus());
      }
    } catch (error) {
      if (abort.signal.aborted) return;
      set(error instanceof ApiError && error.code === 'CEP_NOT_FOUND' ? 'not_found' : 'down');
    }
  };

  useEffect(() => {
    const typed = getValues('address');
    // Rascunho que voltou: a busca que estava no meio foi cancelada quando a tela fechou.
    const interrupted = typed.lookup === 'searching';
    // O CEP veio da criação da conta, e o endereço ainda não.
    const fromAccount = typed.lookup === 'empty' && digits(typed.cep).length === 8;
    searched.current = interrupted || fromAccount ? '' : digits(typed.cep);
    owner.current = searched.current;
    if (interrupted) void find(typed.cep);
    if (fromAccount) {
      void find(typed.cep).then(() => {
        // A pessoa não digitou nada: o endereço achado não conta como mudança, e sair daqui não pergunta.
        if (getValues('address.cep') !== typed.cep) return;
        resetField('address', { defaultValue: getValues('address') });
        // Nem vira rascunho, a não ser que ela já tenha escrito outro campo. Na próxima visita, a busca roda de novo.
        if (Object.keys(draftOf(draft) ?? {}).every((name) => name === 'address')) dropDraft(draft);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na abertura
  }, []);

  const open = lookup === 'found' || lookup === 'partial' || lookup === 'down';
  const cepError = errorOf('address.cep') ?? (lookup === 'not_found' ? CEP_NOT_FOUND : undefined);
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
      <Field
        name="address.cep"
        label="CEP de casa"
        hint="A rua aparece sozinha. Pode ser em outra cidade."
        error={lookup === 'searching' ? undefined : cepError}
      >
        <TextInput
          inputMode="numeric"
          autoComplete="postal-code"
          mask={maskCep}
          {...register('address.cep', { onChange: (event) => void find(event.target.value, true) })}
          suffix={
            lookup === 'searching' && (
              <span role="status" className="flex shrink-0 items-center gap-2 pr-4 text-small text-ink-2">
                <CircleNotchIcon size={18} weight="bold" className="animate-spin" aria-hidden />
                Procurando o endereço
              </span>
            )
          }
        />
      </Field>
      {open && (
        <>
          {lookup === 'partial' && <Note>Este CEP vale para a cidade toda. Escreva a rua e o bairro.</Note>}
          {lookup === 'down' && <Note>A busca do CEP não respondeu. Escreva o endereço.</Note>}
          {lookup === 'down' ? (
            <Field name="address.city" label="Cidade" error={errorOf('address.city')}>
              <Controller
                control={control}
                name="address.city"
                render={({ field }) => <CityInput key={cep} value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} />}
              />
            </Field>
          ) : (
            city && <p className="font-semibold">{cityLabel(city)}</p>
          )}
          <Field name="address.street" label="Rua" error={errorOf('address.street')}>
            <TextInput autoComplete="address-line1" autoCapitalize="words" maxLength={160} {...register('address.street')} />
          </Field>
          <div className="grid gap-6 sm:grid-cols-[10rem_1fr]">
            <Field name="address.number" label="Número" error={errorOf('address.number')}>
              <div className="max-sm:max-w-40">
                <TextInput autoComplete="off" maxLength={10} {...register('address.number')} />
              </div>
            </Field>
            <Field
              name="address.complement"
              label={
                <>
                  Complemento
                  <Optional />
                </>
              }
              error={errorOf('address.complement')}
            >
              <TextInput autoComplete="address-line2" maxLength={80} {...register('address.complement')} />
            </Field>
          </div>
          <Field name="address.district" label="Bairro" error={errorOf('address.district')}>
            <TextInput autoComplete="off" autoCapitalize="words" maxLength={80} {...register('address.district')} />
          </Field>
        </>
      )}
    </StepForm>
  );
}
