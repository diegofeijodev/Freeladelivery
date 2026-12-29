'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { cityLabel } from '@/features/places/city';
import { FUNCTION_LABEL, WEEKDAY_LABEL, WEEKDAY_SHORT } from '@/features/registration/codes';
import { api } from '@/lib/api';
import { clock, fullDay, recentDay } from '@/lib/dates';
import { maskCnpj, maskPhone } from '@/lib/masks';
import { SITE_URL, whatsappLink } from '@/lib/site';
import { Button, TextButton } from '@/ui/button';
import { ErrorNotice, Loading, Skeleton } from '@/ui/feedback';
import { Field, Select, TextArea } from '@/ui/field';
import { CheckCircleIcon, PhoneIcon, WhatsappLogoIcon } from '@/ui/icons';
import { ActiveFilters, CityFilter, CopyButton, EmptyList, ExportButton, FilterSelect, Pages, SearchField } from './list-parts';
import { restaurantMessage } from './messages';
import { useSummary } from './numbers';
import { cityOfParam, cityParam, toQuery, useDebounced, useFilters } from './use-filters';
import {
  RESTAURANT_STATUSES,
  RESTAURANT_STATUS_LABEL,
  interestPage,
  interestSchema,
  type Interest,
  type RestaurantStatus,
  type Summary,
} from './wire';

const PAGE_SIZE = 25;
const COUNTED: Record<RestaurantStatus, [string, string]> = {
  new: ['novo', 'novos'],
  contacted: ['em contato', 'em contato'],
  partner: ['parceiro', 'parceiros'],
  discarded: ['sem interesse', 'sem interesse'],
};

export function Restaurants() {
  const { values, page, set, active } = useFilters(['situacao', 'cidade']);
  const { situacao, cidade } = values;
  const city = cityOfParam(cidade);
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const summary = useSummary();
  const filters = { status: situacao, city_id: city?.id, q: q.length >= 2 ? q : null };
  const query = toQuery({ ...filters, page, page_size: PAGE_SIZE });
  const list = useQuery({
    queryKey: ['staff', 'restaurants', query],
    queryFn: ({ signal }) => api(`/v1/staff/restaurant-interests?${query}`, interestPage, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 0,
    networkMode: 'always',
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total;
  const clear = () => {
    setSearch('');
    set({ situacao: null, cidade: null });
  };
  return (
    <>
      <h1 className="type-title">Restaurantes</h1>
      <div className="mt-2 max-w-[52rem]">
        {summary.data ? (
          <Count {...summary.data} />
        ) : summary.isError ? (
          <ErrorNotice error={summary.error} title="Os números não abriram." onRetry={() => void summary.refetch()} />
        ) : (
          <Skeleton className="h-12" />
        )}
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <SearchField
          label="Buscar restaurante, contato ou CNPJ"
          value={search}
          onChange={(value) => (setSearch(value), page > 1 && set({}))}
        />
        <FilterSelect
          name="situacao"
          label="Situação"
          value={situacao}
          options={RESTAURANT_STATUS_LABEL}
          onChange={(value) => set({ situacao: value })}
        />
        <CityFilter value={city} onChange={(value) => (value || cidade) && set({ cidade: cityParam(value) })} />
        <div className="lg:ml-auto">
          <ExportButton path={`/v1/staff/restaurant-interests/export?${toQuery(filters)}`} total={total} noun="restaurante" />
        </div>
      </div>
      <ActiveFilters
        onClear={clear}
        items={[
          situacao && { label: RESTAURANT_STATUS_LABEL[situacao as RestaurantStatus] ?? situacao, remove: () => set({ situacao: null }) },
          city && { label: cityLabel(city), remove: () => set({ cidade: null }) },
        ].filter((item) => item !== null && item !== '')}
      />
      <div className="mt-5">
        {list.isPending ? (
          <Loading>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="mb-3 h-24" />
            ))}
          </Loading>
        ) : list.isError ? (
          <ErrorNotice error={list.error} title="A lista não abriu." onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          active || q.length >= 2 ? (
            <EmptyList title="Nenhum restaurante com estes filtros.">
              <TextButton onClick={clear}>Limpar filtros</TextButton>
            </EmptyList>
          ) : (
            <EmptyList title="Nenhum restaurante deixou contato ainda. Divulgue a página para restaurantes.">
              <CopyButton text={`${SITE_URL}/restaurantes`} label="Copiar endereço" />
            </EmptyList>
          )
        ) : (
          <div className={list.isPlaceholderData ? 'opacity-60' : undefined}>
            <ul className="border-t border-line-field">
              {items.map((item) => (
                <Row key={item.id} item={item} />
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-small text-ink-2">
                Mostrando {items.length} de {total} {total === 1 ? 'restaurante' : 'restaurantes'}
              </p>
              <Pages page={page} total={total ?? 0} size={PAGE_SIZE} onPage={(next) => set({ pagina: String(next) })} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function Count({ restaurant_interests: { total, by_status }, generated_at }: Summary) {
  return (
    <>
      <p>
        <span className="font-semibold">
          {total} {total === 1 ? 'interessado' : 'interessados'}
        </span>
        {total > 0 &&
          ` = ${RESTAURANT_STATUSES.map((status) => `${by_status[status]} ${COUNTED[status][by_status[status] === 1 ? 0 : 1]}`).join(' + ')}`}
        .
      </p>
      <p className="mt-1 text-small text-ink-2">
        Contatos enviados pela página &quot;Para restaurantes&quot; desde o começo, até {fullDay(generated_at)} às {clock(generated_at)}. O
        mesmo restaurante conta de novo se enviar outra vez depois de um dia.
      </p>
    </>
  );
}

function useSave(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: { status?: RestaurantStatus; note?: string | null }) =>
      api(`/v1/staff/restaurant-interests/${id}`, interestSchema, { method: 'PATCH', body: patch }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['staff', 'restaurants'] }),
        client.invalidateQueries({ queryKey: ['staff', 'summary'] }),
      ]),
  });
}

const needs = ({ functions, couriers_per_day }: Interest): string => {
  const couriers = couriers_per_day > 0 ? `${couriers_per_day} ${couriers_per_day === 1 ? 'motoboy' : 'motoboys'} por dia` : 'motoboy';
  return functions.map((f) => (f === 'courier' ? couriers : FUNCTION_LABEL[f].toLowerCase())).join(', ');
};

function Row({ item }: { item: Interest }) {
  const [open, setOpen] = useState(false);
  const status = useSave(item.id);
  const phone = maskPhone(item.whatsapp);
  const isMobile = /^55\d{2}9\d{8}$/.test(item.whatsapp);
  return (
    <li className="border-b border-line-field py-4">
      <div className="grid gap-x-6 gap-y-2 lg:grid-cols-[1.4fr_1fr_1.2fr_auto_auto] lg:items-center">
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 lg:justify-start">
            <h2 className="min-w-0 truncate font-semibold">{item.restaurant_name}</h2>
            <span className="shrink-0 text-small text-ink-2">{recentDay(item.created_at)}</span>
          </div>
          <p className="text-small text-ink-2">{cityLabel(item.city)}</p>
        </div>
        <p className="min-w-0 break-words">
          {item.contact_name}
          <span className="lg:block max-lg:before:content-[',_']">{phone}</span>
        </p>
        <p className="text-small first-letter:uppercase">
          {needs(item)}.{' '}
          {item.busy_days.length === 7
            ? 'Movimento todos os dias'
            : `Movimento: ${item.busy_days.map((day) => (item.busy_days.length > 3 ? WEEKDAY_SHORT[day].toLowerCase() : WEEKDAY_LABEL[day])).join(', ')}`}
        </p>
        <Field
          name={`situacao-${item.id}`}
          label={<span className="lg:sr-only">Situação</span>}
          className="max-lg:flex-row max-lg:items-center lg:gap-0"
        >
          <Select
            value={status.isPending ? status.variables.status : item.status}
            onChange={(event) => status.mutate({ status: event.target.value as RestaurantStatus })}
          >
            {RESTAURANT_STATUSES.map((code) => (
              <option key={code} value={code}>
                {RESTAURANT_STATUS_LABEL[code]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-center gap-6 lg:justify-end">
          <a
            href={isMobile ? whatsappLink(item.whatsapp, restaurantMessage(item)) : `tel:+${item.whatsapp}`}
            target={isMobile ? '_blank' : undefined}
            rel="noreferrer"
            aria-label={`${isMobile ? 'Conversar' : 'Ligar'}: ${item.restaurant_name}`}
            className="tap inline-flex min-h-11 items-center gap-1.5 font-semibold underline underline-offset-4"
          >
            {isMobile ? <WhatsappLogoIcon size={20} aria-hidden /> : <PhoneIcon size={20} aria-hidden />}
            {isMobile ? 'Conversar' : 'Ligar'}
          </a>
          <TextButton aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Fechar' : 'Abrir'}
          </TextButton>
        </div>
      </div>
      {status.isError && <ErrorNotice error={status.error} className="mt-2" />}
      {open && <Details item={item} />}
    </li>
  );
}

function Details({ item }: { item: Interest }) {
  const [note, setNote] = useState(item.note ?? '');
  const save = useSave(item.id);
  return (
    <div className="mt-4 grid gap-6 rounded-md bg-fill p-4 lg:grid-cols-2">
      <dl className="flex flex-col gap-1.5">
        {[
          ['CNPJ', maskCnpj(item.cnpj)],
          ['E-mail', item.email ?? 'não informou'],
          ['Enviado em', `${fullDay(item.created_at)} às ${clock(item.created_at)}`],
          ['Código do contato', item.id],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-wrap gap-x-2">
            <dt className="text-ink-2">{label}</dt>
            <dd className="min-w-0 break-all">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col items-start gap-3">
        <Field name={`nota-${item.id}`} label="Observação" hint="Só a equipe vê." className="w-full">
          <TextArea
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(event) => (setNote(event.target.value), save.isSuccess && save.reset())}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          <Button size="compact" busy={save.isPending} busyLabel="Salvando" onClick={() => save.mutate({ note: note.trim() || null })}>
            Salvar
          </Button>
          <p role="status">
            {save.isSuccess && (
              <span className="flex items-center gap-1.5 font-semibold text-success">
                <CheckCircleIcon size={18} weight="fill" aria-hidden />
                Alteração salva
              </span>
            )}
          </p>
        </div>
        {save.isError && <ErrorNotice error={save.error} />}
      </div>
    </div>
  );
}
