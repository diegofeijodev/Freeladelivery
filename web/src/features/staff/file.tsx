'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { cityLabel } from '@/features/places/city';
import { findDocument, type DocumentKind } from '@/features/registration/codes';
import { cnhLines, functionNames, motorcycleLines, payoutLines, personalLines, slotLines } from '@/features/registration/describe';
import { ApiError, api } from '@/lib/api';
import { clock, fullDay, shortDay } from '@/lib/dates';
import { isoToDate, maskPhone } from '@/lib/masks';
import { whatsappLink } from '@/lib/site';
import { BackLink, ButtonLink, TextButton, buttonClass } from '@/ui/button';
import { ConfirmDialog } from '@/ui/dialog';
import { ErrorNotice, Loading, Skeleton } from '@/ui/feedback';
import { CaretDownIcon, InfoIcon, WhatsappLogoIcon } from '@/ui/icons';
import { StatusBadge } from '@/ui/status-badge';
import { DecisionPanel } from './decision';
import { DocumentReview, documentTabs } from './file-docs';
import { eventText } from './history';
import { CopyButton } from './list-parts';
import { passwordMessage, statusMessage } from './messages';
import { fileSchema, type RegistrationFile } from './wire';

const CONSENT_LABEL: Record<string, string> = {
  terms: 'Termos de uso',
  privacy: 'Política de privacidade',
  whatsapp: 'Avisos no WhatsApp',
};
const stamp = (at: string) => `${fullDay(at)} às ${clock(at)}`;
/** O primeiro que falta conferir; sem nenhum, o primeiro da fila de abas. */
const firstToReview = (file: RegistrationFile, after?: DocumentKind): DocumentKind | null => {
  const tabs = documentTabs(file);
  const start = after ? tabs.indexOf(after) + 1 : 0;
  return [...tabs.slice(start), ...tabs.slice(0, start)].find((kind) => findDocument(file, kind)?.status === 'sent') ?? null;
};

export function FilePage({ id }: { id: string }) {
  const client = useQueryClient();
  const key = ['staff', 'file', id];
  const file = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api(`/v1/staff/registrations/${id}`, fileSchema, { signal }),
    staleTime: 0,
    networkMode: 'always',
  });
  if (!file.data) {
    const missing = file.error instanceof ApiError && (file.error.status === 404 || file.error.status === 422);
    return (
      <>
        <BackLink href="/equipe">Cadastros</BackLink>
        <div className="mt-6">
          {file.isError ? (
            missing ? (
              <div className="flex flex-col items-start gap-5">
                <h1 className="type-title">Não encontramos este cadastro</h1>
                <p>Ele pode ter sido excluído pela pessoa.</p>
                <ButtonLink href="/equipe">Ver os cadastros</ButtonLink>
              </div>
            ) : (
              <ErrorNotice error={file.error} title="A ficha não abriu." onRetry={() => void file.refetch()} />
            )
          ) : (
            <Loading>
              <Skeleton className="h-9 w-64" />
              <Skeleton className="mt-6 h-[34rem]" />
            </Loading>
          )}
        </div>
      </>
    );
  }
  return <Sheet key={id} file={file.data} onSaved={(saved) => client.setQueryData(key, saved)} onReload={() => void file.refetch()} />;
}

function Sheet({ file, onSaved, onReload }: { file: RegistrationFile; onSaved: (file: RegistrationFile) => void; onReload: () => void }) {
  const { account, status, queue } = file;
  const [picked, setPicked] = useState<DocumentKind | null>(() => firstToReview(file));
  const [asks, setAsks] = useState<string[]>([]);
  const tabs = documentTabs(file);
  const kind = picked && tabs.includes(picked) ? picked : (tabs[0] ?? 'face_photo');
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <BackLink href={status === 'submitted' ? '/equipe?situacao=submitted' : '/equipe'}>Cadastros</BackLink>
        {queue && (
          <p className="text-small text-ink-2">
            {queue.position} de {queue.total} na fila
          </p>
        )}
      </div>
      <div className="mt-5 mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="type-title break-words">{account.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <StatusBadge status={status} />
            <p>
              {functionNames(file.functions) || 'Sem função'}, {cityLabel(account.city)}
            </p>
          </div>
        </div>
        <a
          href={whatsappLink(account.whatsapp, statusMessage(file))}
          target="_blank"
          rel="noreferrer"
          className={buttonClass('secondary', 'compact', 'shrink-0')}
        >
          <WhatsappLogoIcon size={20} weight="bold" aria-hidden />
          Conversar
        </a>
      </div>

      {status === 'draft' && (
        <p className="mb-6 flex items-start gap-2 rounded-md bg-fill p-4">
          <InfoIcon size={22} className="shrink-0" aria-hidden />
          Este cadastro ainda não foi enviado. Dá para ver, mas não para conferir.
        </p>
      )}
      <DocumentReview
        key={kind}
        file={file}
        kind={kind}
        onKind={setPicked}
        asks={asks}
        onAsk={(line, on) => setAsks(on ? [...asks.filter((l) => l !== line), line] : asks.filter((l) => l !== line))}
        onReload={onReload}
        onSaved={(saved, reviewed) => {
          onSaved(saved);
          const next = reviewed && firstToReview(saved, reviewed);
          if (next) setPicked(next);
        }}
      />

      <OtherData file={file} />
      {status !== 'draft' && (
        <DecisionPanel
          file={file}
          asks={asks}
          onReload={onReload}
          onSaved={(saved) => {
            setAsks([]);
            onSaved(saved);
          }}
          onDocument={(next) => {
            setPicked(next);
            requestAnimationFrame(() => document.getElementById(`aba-${next}`)?.focus());
          }}
        />
      )}
      <History file={file} />
      <PasswordLink file={file} />
    </>
  );
}

function OtherData({ file }: { file: RegistrationFile }) {
  const { account, availability, consents, created_at, submitted_at, source } = file;
  const group = (title: string, lines: [string, ReactNode][]) =>
    lines.length > 0 && (
      <div>
        <h3 className="font-semibold">{title}</h3>
        <dl className="mt-1 flex flex-col gap-1.5">
          {lines.map(([label, value], i) => (
            <div key={`${label}${i}`} className="flex flex-wrap gap-x-2">
              {label && <dt className="text-ink-2">{label}</dt>}
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  return (
    <details className="mt-8 border-t border-line">
      <summary className="flex min-h-13 cursor-pointer items-center justify-between font-semibold">
        Outros dados
        <CaretDownIcon size={18} weight="bold" className="in-open:rotate-180" aria-hidden />
      </summary>
      <div className="grid gap-x-10 gap-y-6 pt-2 pb-4 sm:grid-cols-2 lg:grid-cols-3">
        {group('Conta', [
          ['WhatsApp', maskPhone(account.whatsapp)],
          ['E-mail', account.email],
          ['Quer trabalhar em', cityLabel(account.city)],
        ])}
        {group('Dados pessoais', personalLines(file))}
        {group('Horários', [
          ...slotLines(availability?.slots ?? []).map((line): [string, string] => ['', line]),
          ...(availability?.radius_km ? ([['Entrega até', `${availability.radius_km} km`]] satisfies [string, string][]) : []),
        ])}
        {group('Pix e emergência', payoutLines(file))}
        {group('CNH', cnhLines(file))}
        {group('Moto', motorcycleLines(file))}
        {group(
          'Aceites',
          consents.map(({ kind, version, granted, created_at: at }): [string, string] => [
            CONSENT_LABEL[kind] ?? kind,
            granted ? `aceitou a versão ${isoToDate(version)}${version?.slice(10) ?? ''}, em ${stamp(at)}` : `não quer, em ${stamp(at)}`,
          ]),
        )}
        {group('Cadastro', [
          ['Conta criada em', stamp(created_at)],
          ['Último envio em', submitted_at ? stamp(submitted_at) : 'ainda não enviou'],
          ['Veio de', source ?? 'acesso direto'],
        ])}
      </div>
    </details>
  );
}

const FIRST_EVENTS = 8;

function History({ file }: { file: RegistrationFile }) {
  const [all, setAll] = useState(false);
  const shown = all ? file.events : file.events.slice(0, FIRST_EVENTS);
  return (
    <section aria-labelledby="historico" className="mt-12">
      <h2 id="historico" className="type-subheading">
        Histórico
      </h2>
      {shown.length === 0 && <p className="mt-2 text-ink-2">Nada aconteceu com este cadastro ainda.</p>}
      <ul className="mt-2 flex flex-col">
        {shown.map((event) => (
          <li key={event.id} className="flex flex-col gap-x-6 border-b border-line py-2 sm:flex-row">
            <span className="w-32 shrink-0 text-small text-ink-2 tabular-nums sm:pt-0.5">
              {shortDay(event.created_at)} às {clock(event.created_at)}
            </span>
            <span className="min-w-0 break-words whitespace-pre-line">{eventText(event, file.account.name)}</span>
          </li>
        ))}
      </ul>
      {file.events.length > FIRST_EVENTS && (
        <TextButton className="mt-3" onClick={() => setAll(!all)}>
          {all
            ? 'Mostrar menos'
            : file.events_total > file.events.length
              ? `Ver as ${file.events.length} linhas mais novas, de ${file.events_total}`
              : `Ver o histórico inteiro, ${file.events.length} linhas`}
        </TextButton>
      )}
    </section>
  );
}

const linkSchema = z.object({ url: z.string(), expires_at: z.string() });

function PasswordLink({ file: { id, account } }: { file: RegistrationFile }) {
  const [asking, setAsking] = useState(false);
  const link = useMutation({
    mutationFn: () => api(`/v1/staff/registrations/${id}/password-link`, linkSchema, { method: 'POST' }),
    onSuccess: () => setAsking(false),
  });
  const number = maskPhone(account.whatsapp);
  return (
    <section aria-label="Senha" className="mt-10">
      {link.data ? (
        <div className="flex flex-col items-start gap-4 rounded-md bg-fill p-5">
          <p>
            Link pronto. Vale até {shortDay(link.data.expires_at)} às {clock(link.data.expires_at)} e só funciona uma vez. Mande só para{' '}
            {number}.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={whatsappLink(account.whatsapp, passwordMessage(account.name, link.data.url, link.data.expires_at))}
              target="_blank"
              rel="noreferrer"
              className={buttonClass('primary', 'compact')}
            >
              <WhatsappLogoIcon size={20} weight="bold" aria-hidden />
              Abrir WhatsApp com a mensagem
            </a>
            <CopyButton text={link.data.url} label="Copiar link" />
          </div>
        </div>
      ) : (
        <TextButton onClick={() => (link.reset(), setAsking(true))}>Gerar link de nova senha</TextButton>
      )}
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={`Gerar link de nova senha para ${account.name}?`}
        description={`Mande só para ${number}, que é o WhatsApp do cadastro. Quem abrir o link entra na conta.`}
        confirm="Gerar link"
        busy={link.isPending}
        busyLabel="Gerando"
        onConfirm={() => link.mutate()}
      >
        {link.isError && <ErrorNotice error={link.error} />}
      </ConfirmDialog>
    </section>
  );
}
