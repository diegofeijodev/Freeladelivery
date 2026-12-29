'use client';

import clsx from 'clsx';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { STEP_LABEL, type StepCode } from '@/features/registration/codes';
import { ApiError, api } from '@/lib/api';
import { clock, daysBetween, fullDay, shortDay } from '@/lib/dates';
import { ButtonLink, TextButton } from '@/ui/button';
import { ErrorNotice, Skeleton } from '@/ui/feedback';
import type { RegistrationStatus } from '@/ui/status-badge';
import { OPEN_STEPS, fetchSummary, registrationPage, type Summary } from './wire';

const NUMBERS: { status: RegistrationStatus; label: string; about: string; one: string; many: string }[] = [
  { status: 'submitted', label: 'Em análise', about: 'Esperam a equipe', one: 'em análise', many: 'em análise' },
  {
    status: 'changes_requested',
    label: 'Precisa corrigir',
    about: 'Esperam a pessoa corrigir',
    one: 'precisa corrigir',
    many: 'precisam corrigir',
  },
  { status: 'approved', label: 'Aprovados', about: 'Conferidos e certos', one: 'aprovado', many: 'aprovados' },
  { status: 'rejected', label: 'Recusados', about: 'Com motivo gravado', one: 'recusado', many: 'recusados' },
  { status: 'draft', label: 'Incompletos', about: 'Contas sem envio', one: 'incompleto', many: 'incompletos' },
];
const STOPPED: Record<(typeof OPEN_STEPS)[number], string> = {
  functions: 'na função',
  personal: 'em seus dados',
  license: 'em CNH e moto',
  availability: 'nos horários',
  payout: 'no Pix e emergência',
  documents: 'nos documentos',
  review: 'antes de tocar em "Enviar cadastro"',
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const useSummary = () => useQuery({ queryKey: ['staff', 'summary'], queryFn: fetchSummary, staleTime: 0, networkMode: 'always' });
/** O cadastro que espera a equipe há mais tempo. */
export const oldestWaiting = (size = 1) =>
  api(`/v1/staff/registrations?status=submitted&sort=oldest_submitted&page_size=${size}`, registrationPage);

interface Props {
  selected: string | null;
  onStatus: (status: RegistrationStatus | null) => void;
  onStep: (step: StepCode) => void;
}

export function Numbers({ selected, onStatus, onStep }: Props) {
  const summary = useSummary();
  const [open, setOpen] = useState(false);
  const data = summary.data;
  if (summary.isError && !data) {
    return (
      <ErrorNotice
        error={summary.error}
        title={summary.error instanceof ApiError && summary.error.offline ? undefined : 'Os números não abriram.'}
        onRetry={() => void summary.refetch()}
      />
    );
  }
  const byStatus = data?.registrations.by_status;
  const recent = data?.registrations.created_by_day.reduce((sum, { count }) => sum + count, 0);
  return (
    <section aria-label="Números" className="flex flex-col gap-5">
      <ul className="grid gap-x-3 gap-y-2 -mx-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.5fr)]">
        {NUMBERS.map(({ status, label, about }) => (
          <li key={status} className={clsx(status !== 'submitted' && !open && 'max-lg:hidden')}>
            <button
              type="button"
              aria-pressed={selected === status}
              onClick={() => onStatus(selected === status ? null : status)}
              className={clsx(
                'grid h-full w-full content-start rounded-md border-[1.5px] px-3 py-2.5 text-left max-lg:grid-cols-[4.5rem_1fr] max-lg:items-center max-lg:gap-x-2',
                selected === status ? 'border-ink bg-brand' : 'border-transparent hover:bg-fill active:bg-fill-2',
              )}
            >
              <span className="type-number max-lg:row-span-2">{byStatus ? byStatus[status] : <Skeleton className="h-10 w-14" />}</span>
              <span className="font-semibold">{label}</span>
              <span className={clsx('text-small', selected === status ? '' : 'text-ink-2')}>{about}</span>
            </button>
          </li>
        ))}
        <li className={clsx('px-3 py-2.5 lg:border-l lg:border-line lg:pl-6', !open && 'max-lg:hidden')}>
          <div className="grid content-start max-lg:grid-cols-[4.5rem_1fr] max-lg:items-center max-lg:gap-x-2">
            <span className="type-number">{recent ?? <Skeleton className="h-10 w-14" />}</span>
            <span className="font-semibold">Novos em 30 dias</span>
          </div>
          {data && <Bars days={data.registrations.created_by_day} />}
        </li>
      </ul>

      <Oldest waiting={byStatus?.submitted} now={data?.generated_at} />

      <TextButton className="self-start lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Mostrar só a fila' : 'Ver todos os números'}
      </TextButton>
      {data && (
        <div className={clsx('max-w-[52rem] text-small text-ink-2', !open && 'max-lg:hidden')}>
          <p>
            Total {data.registrations.total} ={' '}
            {NUMBERS.map(({ status, one, many }) => plural(data.registrations.by_status[status], one, many)).join(' + ')}. Fonte: cadastros
            gravados no site até {fullDay(data.generated_at)} às {clock(data.generated_at)}, horário de Brasília. Cadastro excluído não
            entra.
          </p>
          <Explained data={data} onStep={onStep} />
        </div>
      )}
      {summary.isError && data && <p className="text-small font-semibold">Números parados desde {clock(data.generated_at)}.</p>}
    </section>
  );
}

function Bars({ days }: { days: Summary['registrations']['created_by_day'] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const [first, last] = [days[0], days.at(-1)];
  return (
    <div className="mt-1">
      <div aria-hidden className="flex h-9 items-end gap-0.5">
        {days.map(({ day, count }) => (
          <span key={day} title={`${shortDay(`${day}T12:00:00-03:00`)}: ${count}`} className="flex h-full flex-1 items-end">
            <span
              className={clsx('w-full', count > 0 ? 'bg-ink' : 'bg-line-field')}
              style={{ height: count > 0 ? `${Math.max(12, (count / max) * 100)}%` : 1 }}
            />
          </span>
        ))}
      </div>
      {first && last && (
        <p className="mt-1 text-small text-ink-2">
          Por dia, de {shortDay(`${first.day}T12:00:00-03:00`)} a {shortDay(`${last.day}T12:00:00-03:00`)}
        </p>
      )}
    </div>
  );
}

function Oldest({ waiting, now }: { waiting: number | undefined; now: string | undefined }) {
  const oldest = useQuery({
    queryKey: ['staff', 'oldest', waiting],
    queryFn: () => oldestWaiting(),
    enabled: Boolean(waiting),
    networkMode: 'always',
  });
  if (waiting === 0) return <p>Ninguém esperando a equipe agora.</p>;
  const first = oldest.data?.items[0];
  if (!first?.submitted_at || !now) return null;
  const days = daysBetween(first.submitted_at, now);
  const since = days === 0 ? 'chegou hoje' : `espera há ${plural(days, 'dia', 'dias')}, desde ${shortDay(first.submitted_at)}`;
  return (
    <div className="flex flex-col gap-3 rounded-md bg-fill p-4 sm:flex-row sm:items-center sm:justify-between">
      <p>O mais antigo em análise {since}.</p>
      <ButtonLink href={`/equipe/cadastros/${first.id}`} size="compact">
        Conferir o mais antigo
      </ButtonLink>
    </div>
  );
}

function Explained({ data, onStep }: { data: Summary; onStep: Props['onStep'] }) {
  const { draft_by_step, by_status, created_by_day } = data.registrations;
  const recent = created_by_day.reduce((sum, { count }) => sum + count, 0);
  return (
    <details className="mt-2">
      <summary className="tap w-fit cursor-pointer font-semibold text-ink underline underline-offset-4">Entenda a conta</summary>
      <div className="mt-3 grid gap-8 text-ink lg:grid-cols-2">
        <dl className="flex flex-col gap-2">
          {[
            ['Em análise', 'cadastros enviados que a equipe ainda não decidiu.'],
            ['Precisa corrigir', 'cadastros devolvidos que a pessoa ainda não mandou de novo.'],
            ['Aprovados', 'cadastros com documentos conferidos.'],
            ['Recusados', 'cadastros recusados, com motivo.'],
            ['Incompletos', 'contas criadas que nunca enviaram o cadastro.'],
            ['Novos em 30 dias', `contas criadas no período, em qualquer situação, contando hoje. As 30 barras somam ${recent}.`],
          ].map(([name, about]) => (
            <div key={name}>
              <dt className="inline font-semibold">{name}: </dt>
              <dd className="inline">{about}</dd>
            </div>
          ))}
        </dl>
        {by_status.draft > 0 && (
          <div>
            <p className="font-semibold">Onde os {plural(by_status.draft, 'incompleto parou', 'incompletos pararam')}</p>
            <ul className="mt-2 flex flex-col gap-2 border-l-2 border-ink pl-4">
              {OPEN_STEPS.filter((step) => draft_by_step[step] > 0).map((step) => (
                <li key={step}>
                  <TextButton onClick={() => onStep(step)} aria-label={`Ver quem parou em ${STEP_LABEL[step]}`}>
                    {plural(draft_by_step[step], 'parou', 'pararam')} {STOPPED[step]}
                  </TextButton>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
