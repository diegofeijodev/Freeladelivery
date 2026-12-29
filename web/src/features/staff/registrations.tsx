'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { cityLabel } from '@/features/places/city';
import { FUNCTION_LABEL, STEP_LABEL, type StepCode } from '@/features/registration/codes';
import { api } from '@/lib/api';
import { recentDay } from '@/lib/dates';
import { SITE_URL, whatsappLink } from '@/lib/site';
import { TextButton } from '@/ui/button';
import { ErrorNotice, Loading, Skeleton } from '@/ui/feedback';
import { CaretRightIcon, WhatsappLogoIcon } from '@/ui/icons';
import { STATUS, StatusBadge } from '@/ui/status-badge';
import { ActiveFilters, CityFilter, CopyButton, EmptyList, ExportButton, FilterSelect, Pages, SearchField } from './list-parts';
import { firstName } from './messages';
import { Numbers, useSummary } from './numbers';
import { cityOfParam, cityParam, toQuery, useDebounced, useFilters } from './use-filters';
import { missingText, registrationPage, type RegistrationRow } from './wire';

const PAGE_SIZE = 25;
const STATUS_LABEL = Object.fromEntries(Object.entries(STATUS).map(([code, { label }]) => [code, label]));

export function Registrations() {
  const { values, page, set, active } = useFilters(['situacao', 'funcao', 'cidade', 'etapa']);
  const { situacao, funcao, cidade, etapa } = values;
  const city = cityOfParam(cidade);
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const summary = useSummary();

  // Na fila, quem espera há mais tempo vem primeiro. No resto, o cadastro mais novo.
  const filters = {
    status: situacao,
    function: funcao,
    city_id: city?.id,
    next_step: etapa,
    q: q.length >= 2 ? q : null,
    sort: situacao === 'submitted' ? 'oldest_submitted' : 'newest',
  };
  const query = toQuery({ ...filters, page, page_size: PAGE_SIZE });
  const list = useQuery({
    queryKey: ['staff', 'registrations', query],
    queryFn: ({ signal }) => api(`/v1/staff/registrations?${query}`, registrationPage, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 0,
    networkMode: 'always',
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total;
  const clear = () => {
    setSearch('');
    set({ situacao: null, funcao: null, cidade: null, etapa: null });
  };
  const everyone = summary.data?.registrations.total;

  return (
    <>
      <h1 className="type-title mb-5">Cadastros</h1>
      <Numbers
        selected={situacao}
        onStatus={(status) => set({ situacao: status, etapa: null })}
        onStep={(step) => set({ situacao: 'draft', etapa: step })}
      />

      <section aria-label="Lista de cadastros" className="mt-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <SearchField label="Buscar nome, CPF ou WhatsApp" value={search} onChange={(value) => (setSearch(value), page > 1 && set({}))} />
          <FilterSelect
            name="situacao"
            label="Situação"
            value={situacao}
            options={STATUS_LABEL}
            onChange={(value) => set({ situacao: value, etapa: null })}
          />
          <CityFilter value={city} onChange={(value) => (value || cidade) && set({ cidade: cityParam(value) })} />
          <FilterSelect name="funcao" label="Função" value={funcao} options={FUNCTION_LABEL} onChange={(value) => set({ funcao: value })} />
          <div className="lg:ml-auto">
            <ExportButton path={`/v1/staff/registrations/export?${toQuery(filters)}`} total={total} noun="cadastro" />
          </div>
        </div>
        <ActiveFilters
          onClear={clear}
          items={[
            situacao && { label: STATUS_LABEL[situacao] ?? situacao, remove: () => set({ situacao: null, etapa: null }) },
            etapa && { label: `Parou em ${STEP_LABEL[etapa as StepCode] ?? etapa}`, remove: () => set({ etapa: null }) },
            city && { label: cityLabel(city), remove: () => set({ cidade: null }) },
            funcao && { label: FUNCTION_LABEL[funcao as keyof typeof FUNCTION_LABEL] ?? funcao, remove: () => set({ funcao: null }) },
          ].filter((item) => item !== null && item !== '')}
        />

        <div className="mt-5">
          {list.isPending ? (
            <Loading>
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="mb-2 h-14" />
              ))}
            </Loading>
          ) : list.isError ? (
            <ErrorNotice error={list.error} title="A lista não abriu." onRetry={() => void list.refetch()} />
          ) : items.length === 0 ? (
            active || q.length >= 2 ? (
              <EmptyList title="Nenhum cadastro com estes filtros.">
                <TextButton onClick={clear}>Limpar filtros</TextButton>
              </EmptyList>
            ) : (
              <EmptyList title="Ninguém se cadastrou ainda. Divulgue o endereço do site para começar.">
                <CopyButton text={SITE_URL} label="Copiar endereço" />
              </EmptyList>
            )
          ) : (
            <div className={list.isPlaceholderData ? 'opacity-60' : undefined}>
              <Table items={items} />
              <Cards items={items} />
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <p className="text-small text-ink-2">
                  Mostrando{' '}
                  {items.length === total ? total : `${(page - 1) * PAGE_SIZE + 1} a ${(page - 1) * PAGE_SIZE + items.length} de ${total}`}
                  {(active || q.length >= 2) && everyone !== undefined
                    ? ` com estes filtros, de ${everyone} cadastros`
                    : total === 1
                      ? ' cadastro'
                      : ' cadastros'}
                </p>
                <Pages page={page} total={total ?? 0} size={PAGE_SIZE} onPage={(next) => set({ pagina: String(next) })} />
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

const jobs = (row: RegistrationRow) => row.functions.map((f) => FUNCTION_LABEL[f]).join(', ') || 'Sem função';
const filePath = (row: RegistrationRow) => `/equipe/cadastros/${row.id}`;

/** A linha inteira abre a ficha: o link do nome cobre a linha, e o WhatsApp fica por cima. */
function Table({ items }: { items: RegistrationRow[] }) {
  return (
    <table className="w-full text-left max-lg:hidden">
      <thead className="border-b border-line-field text-small text-ink-2">
        <tr>
          {['Nome', 'Função', 'Cidade', 'Situação', 'Falta', 'Enviado', ''].map((title) => (
            <th key={title} scope="col" className="py-2 pr-4 font-semibold">
              {title || <span className="sr-only">WhatsApp</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((row) => (
          <tr key={row.id} className="relative border-b border-line hover:bg-fill">
            <th scope="row" className="max-w-64 py-3 pr-4 font-semibold">
              <Link
                href={filePath(row)}
                className="block truncate after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-(--focus)"
              >
                {row.name}
              </Link>
            </th>
            <td className="py-3 pr-4">{jobs(row)}</td>
            <td className="py-3 pr-4">{cityLabel(row.city)}</td>
            <td className="py-3 pr-4">
              <StatusBadge status={row.status} />
            </td>
            <td className="max-w-72 py-3 pr-4">
              <span className="line-clamp-2">{missingText(row.pending)}</span>
            </td>
            <td className="py-3 pr-4 whitespace-nowrap">{row.submitted_at ? recentDay(row.submitted_at) : 'Não enviou'}</td>
            <td className="py-1 text-right">
              <a
                href={whatsappLink(row.whatsapp, `Oi, ${firstName(row.name)}. Aqui é a equipe do Freela Delivery.`)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Conversar com ${row.name} no WhatsApp`}
                title="Conversar no WhatsApp"
                className="relative z-10 inline-grid size-11 place-items-center rounded-sm hover:bg-fill-2"
              >
                <WhatsappLogoIcon size={22} aria-hidden />
              </a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cards({ items }: { items: RegistrationRow[] }) {
  return (
    <ul className="divide-y divide-line lg:hidden">
      {items.map((row) => {
        const { label, text, Icon } = STATUS[row.status];
        const missing = missingText(row.pending);
        return (
          <li key={row.id}>
            <Link href={filePath(row)} className="flex items-center gap-3 py-3.5 active:bg-fill">
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-semibold">{row.name}</span>
                  <span className="shrink-0 text-small text-ink-2">{recentDay(row.submitted_at ?? row.created_at)}</span>
                </span>
                <span className="block text-small text-ink-2">
                  {jobs(row)}, {cityLabel(row.city)}
                </span>
                <span className="mt-0.5 block text-small">
                  <span className={`font-semibold ${text}`}>
                    <Icon size={16} weight="fill" className="mr-1 inline align-[-3px]" aria-hidden />
                    {label}
                  </span>
                  {missing !== 'Nada' && `. Falta: ${missing}`}
                </span>
              </span>
              <CaretRightIcon size={18} weight="bold" className="shrink-0" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
