'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { TicketCut, TicketPaper, TicketRow } from '@/features/pricing/shift-ticket';
import { EXAMPLE, bandLabel, shiftTotals, type PricingValues } from '@/features/pricing/shift';
import { ApiError, api } from '@/lib/api';
import { clock, fullDay } from '@/lib/dates';
import { digits } from '@/lib/masks';
import { brl, parseBrl } from '@/lib/money';
import { Button, TextButton } from '@/ui/button';
import { ConfirmDialog } from '@/ui/dialog';
import { ErrorNotice, Loading, Skeleton } from '@/ui/feedback';
import { Field, FieldError, TextArea, TextInput, fieldId } from '@/ui/field';
import { CheckCircleIcon } from '@/ui/icons';
import { StaleNotice } from './file-docs';
import { pricingHistorySchema, type PricingVersion } from './wire';

const KEY = ['staff', 'pricing'];
const MONEY = 'Digite um valor em reais, como 80,00.';
const MAX_CENTS = 1_000_000;
type Fee = 'arrival_cents' | 'app_fee_cents' | 'pix_fee_cents' | 'insurance_fee_cents';
const FEE_LABEL: Record<Fee, string> = {
  arrival_cents: 'Chegada',
  app_fee_cents: 'Taxa do aplicativo',
  pix_fee_cents: 'Taxa do Pix',
  insurance_fee_cents: 'Taxa do seguro',
};
interface Draft {
  shift_hours: string;
  money: Record<Fee, string>;
  bands: { id: number; km: string; value: string }[];
  reason: string;
}
const plainMoney = (cents: number) => brl(cents).replace(/^R\$\s*/, '');
const toDraft = (v: PricingVersion): Draft => ({
  shift_hours: String(v.shift_hours),
  money: {
    arrival_cents: plainMoney(v.arrival_cents),
    app_fee_cents: plainMoney(v.app_fee_cents),
    pix_fee_cents: plainMoney(v.pix_fee_cents),
    insurance_fee_cents: plainMoney(v.insurance_fee_cents),
  },
  bands: v.bands.map((band, id) => ({ id, km: String(band.max_km), value: plainMoney(band.cents) })),
  reason: '',
});

/** Confere tudo e devolve os valores prontos, ou os erros por campo. A API confere de novo. */
function read(draft: Draft): { values: PricingValues | null; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const cents = (key: string, text: string) => {
    const value = parseBrl(text);
    if (value === null || value > MAX_CENTS) errors[key] = MONEY;
    return value ?? 0;
  };
  const hours = Number(draft.shift_hours);
  if (!(hours >= 1 && hours <= 12)) errors.shift_hours = 'Diga a duração do turno em horas.';
  const values: PricingValues = {
    shift_hours: hours,
    arrival_cents: cents('arrival_cents', draft.money.arrival_cents),
    app_fee_cents: cents('app_fee_cents', draft.money.app_fee_cents),
    pix_fee_cents: cents('pix_fee_cents', draft.money.pix_fee_cents),
    insurance_fee_cents: cents('insurance_fee_cents', draft.money.insurance_fee_cents),
    bands: draft.bands.map((band, i) => ({ max_km: Number(band.km), cents: cents(`band_${i}_value`, band.value) })),
  };
  values.bands.forEach(({ max_km }, i) => {
    if (max_km < 1 || max_km > 50) errors[`band_${i}_km`] = 'Use um número inteiro de 1 a 50 km.';
    else if (i > 0 && max_km <= (values.bands[i - 1]?.max_km ?? 0))
      errors[`band_${i}_km`] = 'Cada faixa precisa ir mais longe que a anterior.';
  });
  if (values.bands.length === 0) errors.bands = 'Informe pelo menos uma faixa de distância.';
  return { values: Object.keys(errors).length === 0 ? values : null, errors };
}

/** Só as linhas que mudaram, com antes e depois. */
function changesOf(before: PricingValues, after: PricingValues): [string, string, string][] {
  const list: [string, string, string][] = [];
  const add = (label: string, from: string, to: string) => from !== to && list.push([label, from, to]);
  add('Duração do turno', `${before.shift_hours} horas`, `${after.shift_hours} horas`);
  for (const fee of Object.keys(FEE_LABEL) as Fee[]) add(FEE_LABEL[fee], brl(before[fee]), brl(after[fee]));
  for (let i = 0; i < Math.max(before.bands.length, after.bands.length); i += 1) {
    const text = ({ bands }: PricingValues) => (bands[i] ? `${bandLabel(bands, i)}: ${brl(bands[i].cents)}` : 'não tinha');
    add(`Faixa ${i + 1}`, text(before), after.bands[i] ? text(after) : 'sai');
  }
  return list;
}

export function PricingPage() {
  const client = useQueryClient();
  const pricing = useQuery({
    queryKey: KEY,
    queryFn: () => api('/v1/staff/pricing', pricingHistorySchema),
    staleTime: 0,
    networkMode: 'always',
  });
  const [published, setPublished] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  return (
    <>
      <h1 className="type-title">Valores do turno</h1>
      {pricing.data ? (
        <>
          <p className="mt-2 text-ink-2">{since(pricing.data.current)}</p>
          {published && (
            <p role="status" className="mt-3 flex items-center gap-1.5 font-semibold text-success">
              <CheckCircleIcon size={20} weight="fill" aria-hidden />
              Valores novos no ar desde {clock(published)}
            </p>
          )}
          <Editor
            key={`${pricing.data.current.version}-${round}`}
            current={pricing.data.current}
            onPublished={(data) => {
              client.setQueryData(KEY, data);
              void client.invalidateQueries({ queryKey: ['pricing'] });
              setPublished(data.current.published_at);
              window.scrollTo({ top: 0 });
            }}
            onReload={() => void pricing.refetch().then(() => setRound((n) => n + 1))}
          />
          <Versions versions={[pricing.data.current, ...pricing.data.history]} />
        </>
      ) : pricing.isError ? (
        <ErrorNotice className="mt-6" error={pricing.error} title="Os valores não abriram." onRetry={() => void pricing.refetch()} />
      ) : (
        <Loading>
          <Skeleton className="mt-6 h-96" />
        </Loading>
      )}
    </>
  );
}

const by = (v: PricingVersion) => v.published_by ?? 'carga inicial';
const since = (v: PricingVersion) => `Valem desde ${fullDay(v.published_at)} às ${clock(v.published_at)}. Quem mudou: ${by(v)}.`;

interface EditorProps {
  current: PricingVersion;
  onPublished: (data: { current: PricingVersion; history: PricingVersion[] }) => void;
  onReload: () => void;
}

function Editor({ current, onPublished, onReload }: EditorProps) {
  const [draft, setDraft] = useState(() => toDraft(current));
  const [nextId, setNextId] = useState(100);
  const [checked, setChecked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const { values, errors } = read(draft);
  const reasonError = draft.reason.trim().length < 3 ? 'Escreva o motivo da mudança.' : undefined;
  const publish = useMutation({
    mutationFn: (body: PricingValues) =>
      api('/v1/staff/pricing', pricingHistorySchema, {
        method: 'POST',
        body: { ...body, base_version: current.version, reason: draft.reason.trim() },
      }),
    onSuccess: onPublished,
    onSettled: () => setAsking(false),
  });
  const error = (name: string) => (checked ? errors[name] : undefined);
  const patch = (next: Partial<Draft>) => {
    setNotice(null);
    setDraft({ ...draft, ...next });
  };
  const changes = values ? changesOf(current, values) : [];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    publish.reset();
    setChecked(true);
    const first = Object.keys(errors)[0] ?? (values && changes.length > 0 && reasonError ? 'reason' : undefined);
    if (first) return document.getElementById(fieldId(first))?.focus();
    if (changes.length === 0) return setNotice('Nenhum valor foi mudado.');
    setAsking(true);
  };

  const money = (fee: Fee, hint?: string) => (
    <Field name={fee} label={FEE_LABEL[fee]} hint={hint} error={error(fee)}>
      <div className="max-w-44">
        <TextInput
          compact
          inputMode="decimal"
          autoComplete="off"
          prefix="R$"
          value={draft.money[fee]}
          onChange={(event) => patch({ money: { ...draft.money, [fee]: event.target.value } })}
        />
      </div>
    </Field>
  );
  const setBand = (i: number, change: Partial<Draft['bands'][number]>) =>
    patch({ bands: draft.bands.map((band, at) => (at === i ? { ...band, ...change } : band)) });
  const last = values?.bands.at(-1)?.max_km;

  return (
    <form onSubmit={submit} noValidate className="mt-8 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="flex flex-col gap-6">
        <h2 className="type-heading">O motoboy recebe</h2>
        <Field name="shift_hours" label="Duração do turno" error={error('shift_hours')}>
          <div className="flex max-w-44 items-center gap-3">
            <TextInput
              compact
              inputMode="numeric"
              autoComplete="off"
              mask={(value) => digits(value).slice(0, 2)}
              value={draft.shift_hours}
              onChange={(event) => patch({ shift_hours: event.target.value })}
            />
            horas
          </div>
        </Field>
        {money('arrival_cents', 'Valor fixo por turno cumprido.')}
        <Field group name="bands" label="Entregas por distância" error={error('bands')}>
          <ul className="flex flex-col gap-4">
            {draft.bands.map((band, i) => {
              const name = i === 0 ? 'Até' : `De ${draft.bands[i - 1]?.km || '?'} até`;
              return (
                <li key={band.id}>
                  <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
                    <span className="w-20 pb-2.5">{name}</span>
                    <Field
                      name={`band_${i}_km`}
                      label={<span className="sr-only">{`Faixa ${i + 1}, distância em km`}</span>}
                      className="w-24 gap-0"
                    >
                      <TextInput
                        compact
                        inputMode="numeric"
                        autoComplete="off"
                        suffix={<span className="pr-3 text-ink-2">km</span>}
                        mask={(value) => digits(value).slice(0, 2)}
                        value={band.km}
                        onChange={(event) => setBand(i, { km: event.target.value })}
                      />
                    </Field>
                    <Field
                      name={`band_${i}_value`}
                      label={<span className="sr-only">{`Faixa ${i + 1}, valor por entrega`}</span>}
                      className="w-36 gap-0"
                    >
                      <TextInput
                        compact
                        inputMode="decimal"
                        autoComplete="off"
                        prefix="R$"
                        value={band.value}
                        onChange={(event) => setBand(i, { value: event.target.value })}
                      />
                    </Field>
                    {draft.bands.length > 1 && (
                      <TextButton
                        className="pb-2.5"
                        aria-label={`Tirar faixa ${i + 1}`}
                        onClick={() => patch({ bands: draft.bands.filter((_, at) => at !== i) })}
                      >
                        Tirar
                      </TextButton>
                    )}
                  </div>
                  {(error(`band_${i}_km`) ?? error(`band_${i}_value`)) && (
                    <div className="mt-1.5">
                      <FieldError>{error(`band_${i}_km`) ?? error(`band_${i}_value`)}</FieldError>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {last && <p className="text-small text-ink-2">Acima de {last} km não tem entrega.</p>}
            {draft.bands.length < 10 && (
              <TextButton
                onClick={() => {
                  patch({ bands: [...draft.bands, { id: nextId, km: '', value: '' }] });
                  setNextId(nextId + 1);
                }}
              >
                Pôr outra faixa
              </TextButton>
            )}
          </div>
        </Field>
        <h2 className="type-heading mt-2">O restaurante paga, por motoboy que cumpriu o turno</h2>
        {money('app_fee_cents')}
        {money('pix_fee_cents')}
        {money('insurance_fee_cents', 'Com zero, a linha some do site.')}
      </div>
      <div className="lg:row-span-2">
        <Example values={values} current={current} />
      </div>
      <div className="flex flex-col gap-6">
        <Field
          name="reason"
          label="Motivo da mudança"
          hint="Fica no histórico, ao lado de quem mudou."
          error={checked && changes.length > 0 ? reasonError : undefined}
        >
          <TextArea rows={2} maxLength={200} value={draft.reason} onChange={(event) => patch({ reason: event.target.value })} />
        </Field>
        {notice && <p role="status">{notice}</p>}
        {publish.isError &&
          (publish.error instanceof ApiError && publish.error.offline ? (
            <ErrorNotice error={publish.error} title="Sem conexão. Os valores do site não mudaram." />
          ) : (
            <StaleNotice error={publish.error} onReload={onReload} />
          ))}
        <Button type="submit" className="w-full sm:w-auto sm:self-start">
          Mudar valores
        </Button>
      </div>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Mudar os valores a partir de agora?"
        description={`O site passa a mostrar estes valores na hora. Os antigos ficam no histórico, com o motivo: "${draft.reason.trim()}".`}
        confirm="Mudar valores"
        busy={publish.isPending}
        busyLabel="Mudando"
        onConfirm={() => values && publish.mutate(values)}
      >
        <dl className="flex flex-col gap-2">
          {changes.map(([label, from, to]) => (
            <div key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd>
                Antes: {from}. Agora: {to}.
              </dd>
            </div>
          ))}
        </dl>
      </ConfirmDialog>
    </form>
  );
}

/** O mesmo turno de exemplo do site, calculado com o que está digitado. */
function Example({ values, current }: { values: PricingValues | null; current: PricingVersion }) {
  const shown = values ?? current;
  const counts = shown.bands.map((_, i) => EXAMPLE[i] ?? 0);
  const totals = shiftTotals(shown, counts);
  const before = shiftTotals(
    current,
    current.bands.map((_, i) => EXAMPLE[i] ?? 0),
  );
  return (
    <section aria-label="Exemplo" data-surface="brand" className="rounded-card bg-brand p-5 lg:sticky lg:top-6">
      <h2 className="type-subheading mb-3">Exemplo com estes valores</h2>
      <TicketPaper>
        <TicketRow label={`Chegada, turno de ${shown.shift_hours} horas`} value={brl(shown.arrival_cents)} />
        {shown.bands.map(
          (_, i) =>
            counts[i] !== 0 && (
              <TicketRow
                key={i}
                label={`${counts[i]} ${counts[i] === 1 ? 'entrega' : 'entregas'}, ${bandLabel(shown.bands, i).toLowerCase()}`}
                value={brl(totals.perBand[i] ?? 0)}
              />
            ),
        )}
        <TicketCut />
        <TicketRow strong label="Motoboy recebe" value={brl(totals.courier)} />
        <TicketRow label="Taxas" value={brl(totals.fees)} />
        <TicketCut />
        <p>Restaurante paga</p>
        <p className="type-number">{brl(totals.restaurant)}</p>
      </TicketPaper>
      <p className="mt-3 px-4 text-small text-ink-2" aria-live="polite">
        {values
          ? `Antes: ${brl(before.restaurant)}. Agora: ${brl(totals.restaurant)}. Taxas = aplicativo + Pix + seguro.`
          : 'Algum valor está incompleto. O exemplo mostra os valores que estão no ar.'}
      </p>
    </section>
  );
}

function Versions({ versions }: { versions: PricingVersion[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section aria-labelledby="historico-valores" className="mt-14">
      <h2 id="historico-valores" className="type-subheading">
        Histórico
      </h2>
      <ul className="mt-2">
        {versions.map((v, i) => (
          <li key={v.version} className="border-b border-line py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <p>
                {fullDay(v.published_at)} às {clock(v.published_at)}, {by(v)}
                {i === 0 && ', em vigor'}. Motivo: {v.reason}
              </p>
              <TextButton aria-expanded={open === v.version} onClick={() => setOpen(open === v.version ? null : v.version)}>
                {open === v.version ? 'Fechar' : 'Ver valores'}
              </TextButton>
            </div>
            {open === v.version && (
              <dl className="mt-3 flex max-w-96 flex-col gap-1">
                {[
                  ['Duração do turno', `${v.shift_hours} horas`],
                  ['Chegada', brl(v.arrival_cents)],
                  ...v.bands.map((band, at) => [bandLabel(v.bands, at), brl(band.cents)]),
                  ['Taxa do aplicativo', brl(v.app_fee_cents)],
                  ['Taxa do Pix', brl(v.pix_fee_cents)],
                  ['Taxa do seguro', brl(v.insurance_fee_cents)],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-ink-2">{label}</dt>
                    <dd className="tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
