'use client';

import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { useState } from 'react';
import { DocumentDialog, DocumentStage, useDocumentFile, useObjectUrl } from '@/features/documents/viewer';
import {
  DOCUMENT_IN_SENTENCE,
  DOCUMENT_LABEL,
  EAR_LABEL,
  COURSE_LABEL,
  OWNERSHIP_LABEL,
  PLATE_USE_LABEL,
  REJECT_REASONS,
  REJECT_REASON_LABEL,
  asksCourseProof,
  findDocument,
  isCourier,
  rejectionText,
  type DocumentKind,
  type RejectReason,
} from '@/features/registration/codes';
import { api } from '@/lib/api';
import { fullYears } from '@/lib/checks';
import { recentDay, today } from '@/lib/dates';
import { isoToDate, maskCpf, maskPlate } from '@/lib/masks';
import { Button, TextButton } from '@/ui/button';
import { CheckBox, Choice } from '@/ui/choice';
import { ErrorNotice } from '@/ui/feedback';
import { Field, TextArea } from '@/ui/field';
import { CheckCircleIcon, CircleDashedIcon, WarningCircleIcon } from '@/ui/icons';
import { ScrollRow } from '@/ui/scroll-row';
import { fileSchema, type RegistrationFile } from './wire';

const TAB: Record<DocumentKind, string> = {
  face_photo: 'Rosto',
  cnh_digital: 'CNH',
  cnh_front: 'CNH frente',
  cnh_back: 'CNH verso',
  crlv: 'CRLV',
  course_proof: 'Curso',
};

/** As abas desta pessoa. Sem CNH nenhuma, aparece uma aba só para pedir. */
export function documentTabs(file: RegistrationFile): DocumentKind[] {
  if (!isCourier(file)) return ['face_photo'];
  const inPhotos = findDocument(file, 'cnh_front') ?? findDocument(file, 'cnh_back');
  const cnh: DocumentKind[] = inPhotos && !findDocument(file, 'cnh_digital') ? ['cnh_front', 'cnh_back'] : ['cnh_digital'];
  return ['face_photo', ...cnh, 'crlv', ...(asksCourseProof(file) ? (['course_proof'] as const) : [])];
}

const years = (from: string) => {
  const n = fullYears(from, today());
  return n === 1 ? '1 ano' : `${n} anos`;
};
type Row = { name: string; value: string; attention?: boolean };

/** Só o que dá para comparar com o documento aberto. */
function rowsFor(kind: DocumentKind, { account, personal, license }: RegistrationFile): Row[] {
  const name = { name: 'Nome', value: account.name };
  if (kind === 'crlv') {
    if (!license) return [];
    const { plate, plate_use, model, year, ownership } = license.motorcycle;
    return [
      { name: 'Placa', value: maskPlate(plate) },
      { name: 'Placa particular ou de aluguel', value: PLATE_USE_LABEL[plate_use] },
      { name: 'Marca e modelo', value: model },
      { name: 'Ano da moto', value: String(year) },
      { name: 'A moto é', value: OWNERSHIP_LABEL[ownership].toLowerCase() },
    ];
  }
  if (kind === 'course_proof') return [name, ...(license ? [{ name: 'Curso', value: COURSE_LABEL[license.course_status] }] : [])];
  const person = [
    name,
    ...(personal
      ? [
          { name: 'CPF', value: maskCpf(personal.cpf) },
          { name: 'Nascimento', value: `${isoToDate(personal.birth_date)}, ${years(personal.birth_date)}` },
        ]
      : []),
  ];
  if (kind === 'face_photo' || !license) return person;
  return [
    ...person,
    { name: 'Número da CNH', value: license.cnh_number },
    { name: 'Categoria', value: license.cnh_category },
    { name: 'Validade', value: isoToDate(license.cnh_expires_on), attention: license.cnh_expires_on < today() },
    ...(license.category_a_since
      ? [{ name: 'Categoria A desde', value: `${isoToDate(license.category_a_since)}, ${years(license.category_a_since)}` }]
      : []),
    { name: 'EAR', value: EAR_LABEL[license.ear] },
  ];
}

interface Props {
  file: RegistrationFile;
  kind: DocumentKind;
  onKind: (kind: DocumentKind) => void;
  /** Linhas que vão para a mensagem de "Pedir correção". */
  asks: string[];
  onAsk: (line: string, on: boolean) => void;
  onSaved: (file: RegistrationFile, reviewed: DocumentKind | null) => void;
  onReload: () => void;
}

export function DocumentReview({ file, kind, onKind, asks, onAsk, onSaved, onReload }: Props) {
  const tabs = documentTabs(file);
  const document = findDocument(file, kind);
  const path = `/v1/staff/registrations/${file.id}/documents/${kind}`;
  const [full, setFull] = useState(false);
  const [marking, setMarking] = useState(false);
  const missing = kind === 'cnh_digital' ? 'a CNH' : DOCUMENT_IN_SENTENCE[kind];
  const missingLine = `Falta enviar ${missing}.`;
  return (
    <section aria-label="Documentos" className="grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <ScrollRow role="tablist" aria-label="Documentos" className="-mx-1 flex gap-1 px-1 pb-2">
          {tabs.map((tab) => {
            const status = findDocument(file, tab)?.status;
            const Icon =
              status === 'accepted' ? CheckCircleIcon : status === 'rejected' ? WarningCircleIcon : status ? null : CircleDashedIcon;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                id={`aba-${tab}`}
                aria-selected={tab === kind}
                aria-controls="documento"
                onClick={() => onKind(tab)}
                className={clsx(
                  'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm border-[1.5px] px-3 font-semibold',
                  tab === kind ? 'border-ink bg-brand' : 'border-transparent hover:bg-fill',
                )}
              >
                {Icon && <Icon size={18} weight={status ? 'fill' : 'regular'} aria-hidden />}
                {TAB[tab]}
                <span className="sr-only">
                  {status === 'accepted'
                    ? ', certo'
                    : status === 'rejected'
                      ? ', pedimos outro'
                      : status
                        ? ', falta conferir'
                        : ', falta enviar'}
                </span>
              </button>
            );
          })}
        </ScrollRow>
        <div id="documento" role="tabpanel" aria-labelledby={`aba-${kind}`}>
          {document ? (
            <>
              <div className="h-[26rem] overflow-hidden rounded-md lg:h-[34rem]">
                <DocumentStage
                  key={document.id}
                  path={path}
                  id={document.id}
                  label={`${DOCUMENT_LABEL[kind]} de ${file.account.name}`}
                  extra="Abrir em outra aba"
                />
              </div>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 text-small text-ink-2">
                <p>
                  Enviado {['hoje', 'ontem'].includes(recentDay(document.uploaded_at)) ? '' : 'em '}
                  {recentDay(document.uploaded_at)}. Fica registrado que você abriu.
                </p>
                <TextButton className="text-ink lg:hidden" onClick={() => setFull(true)}>
                  Ver em tela cheia
                </TextButton>
              </div>
            </>
          ) : (
            <div className="flex min-h-48 flex-col items-start justify-center gap-4 rounded-md bg-fill p-6">
              <p>A pessoa ainda não enviou {missing}.</p>
              {file.status !== 'draft' &&
                (asks.includes(missingLine) ? (
                  <p role="status" className="flex items-center gap-2 font-semibold">
                    <CheckCircleIcon size={20} weight="fill" className="text-success" aria-hidden />
                    Vai na mensagem de &quot;Pedir correção&quot;
                  </p>
                ) : (
                  <Button tone="secondary" size="compact" onClick={() => onAsk(missingLine, true)}>
                    Pedir este documento
                  </Button>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0">
        <h2 className="type-subheading">Compare com o documento</h2>
        <dl className="mt-2">
          {rowsFor(kind, file).map(({ name, value, attention }) => {
            const line = `${name} não bate com o documento. Confira e corrija.`;
            return (
              <div key={name} className="flex min-h-11 items-center gap-3 border-b border-line py-2">
                {marking && (
                  <label className="tap">
                    <CheckBox
                      checked={asks.includes(line)}
                      onChange={(event) => onAsk(line, event.target.checked)}
                      aria-label={`${name} não bate`}
                    />
                  </label>
                )}
                <dt className="w-32 shrink-0 text-small text-ink-2">{name}</dt>
                <dd className="min-w-0 flex-1 break-words">
                  {value}
                  {attention && <span className="ml-2 font-semibold text-warning">Conferir</span>}
                </dd>
              </div>
            );
          })}
        </dl>
        {file.status !== 'draft' && kind !== 'face_photo' && document && (
          <div className="mt-3">
            <TextButton aria-expanded={marking} onClick={() => setMarking(!marking)}>
              {marking ? 'Pronto' : 'Algum dado não bate'}
            </TextButton>
            {marking && (
              <p className="mt-2 text-small text-ink-2">Marque o que está errado. Vai pronto na mensagem de &quot;Pedir correção&quot;.</p>
            )}
          </div>
        )}
        <OtherFace file={file} kind={kind} onKind={onKind} />
        {document && file.status !== 'draft' && (
          <ReviewButtons key={`${document.id}${document.status}`} file={file} kind={kind} onSaved={onSaved} onReload={onReload} />
        )}
      </div>
      {full && document && <DocumentDialog path={path} id={document.id} label={TAB[kind]} onClose={() => setFull(false)} />}
    </section>
  );
}

/** Rosto e CNH se conferem juntos: a foto da outra aba aparece pequena ao lado. */
function OtherFace({ file, kind, onKind }: { file: RegistrationFile; kind: DocumentKind; onKind: (kind: DocumentKind) => void }) {
  const isCnh = kind === 'cnh_digital' || kind === 'cnh_front';
  const other = isCnh
    ? 'face_photo'
    : kind === 'face_photo'
      ? (findDocument(file, 'cnh_front')?.kind ?? findDocument(file, 'cnh_digital')?.kind)
      : undefined;
  const document = other && findDocument(file, other);
  if (!other || !document) return null;
  const isPdf = document.mime_type === 'application/pdf';
  return (
    <div className="mt-5">
      <p className="mb-2 font-semibold">{isCnh ? 'É a mesma pessoa?' : 'Compare com a foto da CNH'}</p>
      {isPdf ? (
        <TextButton onClick={() => onKind(other)}>Abrir a CNH</TextButton>
      ) : (
        <button
          type="button"
          onClick={() => onKind(other)}
          aria-label={isCnh ? 'Abrir a foto do rosto' : 'Abrir a CNH'}
          className="block overflow-hidden rounded-sm bg-ink"
        >
          <Small path={`/v1/staff/registrations/${file.id}/documents/${other}`} id={document.id} />
        </button>
      )}
    </div>
  );
}

function Small({ path, id }: { path: string; id: string }) {
  const url = useObjectUrl(useDocumentFile(path, id).data);
  // eslint-disable-next-line @next/next/no-img-element -- arquivo protegido, aberto da memória
  return url ? <img src={url} alt="" className="h-40 w-full object-contain" /> : <span className="block h-40 w-56" />;
}

function ReviewButtons({ file, kind, onSaved, onReload }: Pick<Props, 'file' | 'kind' | 'onSaved' | 'onReload'>) {
  const document = findDocument(file, kind);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<RejectReason | null>(null);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<{ reason?: string; note?: string }>({});
  const review = useMutation({
    mutationFn: (status: 'accepted' | 'rejected') =>
      api(`/v1/staff/registrations/${file.id}/documents/${kind}/review`, fileSchema, {
        method: 'PUT',
        body: { document_id: document?.id, status, ...(status === 'rejected' && { reason, note: note.trim() || null }) },
      }),
    onSuccess: (saved, status) => onSaved(saved, status === 'accepted' ? kind : null),
  });
  const reject = () => {
    const next = {
      reason: reason ? undefined : 'Escolha o motivo de cada item que precisa corrigir.',
      note: reason === 'other' && !note.trim() ? 'Escreva o motivo. A pessoa vai ler esse texto.' : undefined,
    };
    setProblem(next);
    if (!next.reason && !next.note) review.mutate('rejected');
  };
  if (!document) return null;
  if (file.status === 'approved') {
    return <p className="mt-6 text-small text-ink-2">Este cadastro já está aprovado. Para recusar um documento, peça correção primeiro.</p>;
  }
  return (
    <div className="mt-6 flex flex-col gap-4">
      {document.status === 'accepted' && (
        <p className="flex items-center gap-2 font-semibold text-success">
          <CheckCircleIcon size={20} weight="fill" aria-hidden />
          Conferido, está certo
        </p>
      )}
      {document.status === 'rejected' && (
        <div>
          <p className="flex items-center gap-2 font-semibold text-warning">
            <WarningCircleIcon size={20} weight="fill" aria-hidden />
            Pedimos outro
          </p>
          <p className="mt-1">{rejectionText(kind, document.reject_reason, document.note)}</p>
        </div>
      )}
      {asking ? (
        <>
          <Field group name="motivo" label={`O que tem de errado com ${DOCUMENT_IN_SENTENCE[kind]}?`} error={problem.reason}>
            <Choice
              name="motivo"
              options={REJECT_REASONS.filter((r) => r !== 'face_mismatch' || kind === 'face_photo').map((value) => ({
                value,
                label: REJECT_REASON_LABEL[value],
              }))}
              value={reason}
              onChange={setReason}
            />
          </Field>
          {reason && (
            <Field
              name="observacao"
              label={reason === 'other' ? 'Escreva o motivo' : 'Quer explicar melhor?'}
              hint={reason === 'other' ? 'A pessoa vai ler esse texto.' : `A pessoa já vai ler: "${rejectionText(kind, reason, null)}"`}
              error={problem.note}
            >
              <TextArea rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          )}
          <div className="flex flex-wrap items-center gap-5">
            <Button size="compact" busy={review.isPending} busyLabel="Salvando" onClick={reject}>
              Pedir outro
            </Button>
            <TextButton onClick={() => setAsking(false)}>Voltar</TextButton>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-3">
          {document.status !== 'accepted' && (
            <Button size="compact" busy={review.isPending} busyLabel="Salvando" onClick={() => review.mutate('accepted')}>
              Está certo
            </Button>
          )}
          <Button size="compact" tone="secondary" onClick={() => setAsking(true)}>
            {document.status === 'rejected' ? 'Mudar o motivo' : 'Pedir outro'}
          </Button>
        </div>
      )}
      {review.isError && <StaleNotice error={review.error} onReload={onReload} />}
    </div>
  );
}

/** Quando a ficha ficou velha, tentar de novo não resolve: precisa atualizar. */
export function StaleNotice({ error, onReload }: { error: unknown; onReload: () => void }) {
  const code = (error as { code?: string }).code ?? '';
  const stale = ['REGISTRATION_CHANGED', 'DOCUMENT_CHANGED', 'ALREADY_APPROVED', 'NOT_SUBMITTED', 'PRICING_CHANGED', 'NOT_FOUND'].includes(
    code,
  );
  return (
    <div className="flex flex-col items-start gap-3">
      <ErrorNotice error={error} />
      {stale && (
        <Button size="compact" tone="secondary" onClick={onReload}>
          Atualizar
        </Button>
      )}
    </div>
  );
}
