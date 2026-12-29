'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { DOCUMENT_LABEL, isCourier, rejectedDocuments, type DocumentKind } from '@/features/registration/codes';
import { ApiError, api } from '@/lib/api';
import { clock, recentDay, today } from '@/lib/dates';
import { isoToDate } from '@/lib/masks';
import { whatsappLink } from '@/lib/site';
import { Button, ButtonLink, TextButton, buttonClass } from '@/ui/button';
import { CheckLine, Choice } from '@/ui/choice';
import { ConfirmDialog } from '@/ui/dialog';
import { Field, FieldError, TextArea, TextInput, fieldId } from '@/ui/field';
import { InfoIcon, WhatsappLogoIcon } from '@/ui/icons';
import { STATUS } from '@/ui/status-badge';
import { StaleNotice } from './file-docs';
import { firstName, statusMessage } from './messages';
import { oldestWaiting } from './numbers';
import { blockersText, fileSchema, type RegistrationFile } from './wire';

type Decision = 'approve' | 'request_changes' | 'reject';
type Requirement = 'requirement.cnh_valid' | 'requirement.ear' | 'requirement.course';
const REJECTIONS = {
  someone_else: { label: 'Documento de outra pessoa', text: 'Os documentos não são da pessoa do cadastro.' },
  repeated: { label: 'Cadastro repetido', text: 'Já existe outro cadastro com os seus dados.' },
  other: { label: 'Outro motivo', text: '' },
} as const;
const WHY_EMPTY = 'Escreva o motivo. A pessoa vai ler esse texto.';

interface Props {
  file: RegistrationFile;
  asks: string[];
  onSaved: (file: RegistrationFile) => void;
  onReload: () => void;
  onDocument: (kind: DocumentKind) => void;
}

export function DecisionPanel({ file, asks, onSaved, onReload, onDocument }: Props) {
  const { status, account, license, documents, warnings } = file;
  const courier = isCourier(file) && license !== null;
  const [confirmed, setConfirmed] = useState<Requirement[]>([]);
  const [where, setWhere] = useState('');
  const [problem, setProblem] = useState<{ where?: string; blocked?: boolean; message?: string }>({});
  const [asking, setAsking] = useState<Decision | null>(null);
  const [message, setMessage] = useState('');
  const [rejection, setRejection] = useState<keyof typeof REJECTIONS | null>(null);
  const box = useRef<HTMLElement>(null);

  const expired = courier && license.cnh_expires_on < today();
  const courseNotDone = license?.course_status === 'not_done';
  const blockers = file.pending.filter(({ code }) => !(confirmed as string[]).includes(code));
  const rejected = rejectedDocuments(file);

  const decide = useMutation({
    mutationFn: (decision: Decision) =>
      api(`/v1/staff/registrations/${file.id}/decision`, fileSchema, {
        method: 'POST',
        body: {
          version: file.version,
          decision,
          ...(decision === 'approve'
            ? { confirmed_requirements: confirmed, note: where.trim() || null }
            : { message: message.trim() || null }),
        },
      }),
    onSuccess: (saved) => {
      setAsking(null);
      setConfirmed([]);
      onSaved(saved);
    },
    onError: (error) => {
      // Erro de campo fica na janela, ao lado do texto. O resto aparece na ficha, onde está o "Atualizar".
      if (!(error instanceof ApiError) || !error.fields.message) setAsking(null);
    },
  });
  const fieldError = decide.error instanceof ApiError ? decide.error.fields : {};

  const open = (decision: Decision) => {
    decide.reset();
    setProblem({});
    if (decision === 'approve') {
      if (blockers.length > 0) {
        setProblem({ blocked: true });
        return goTo(blockers[0]?.code ?? '');
      }
      if (expired && !where.trim()) {
        setProblem({ where: 'Escreva onde você viu que a CNH vale.' });
        return document.getElementById(fieldId('onde-viu'))?.focus();
      }
    }
    if (decision === 'request_changes') setMessage(asks.join('\n'));
    if (decision === 'reject') {
      setRejection(null);
      setMessage('');
    }
    setAsking(decision);
  };
  const goTo = (code: string) => {
    const waiting = documents.find(
      (d) => d.status === 'sent' && (code === 'document.cnh' ? d.kind.startsWith('cnh') : code === `document.${d.kind}`),
    );
    if (waiting) onDocument(waiting.kind);
    else box.current?.querySelector<HTMLInputElement>('input:not(:checked)')?.focus();
  };
  const submit = (decision: Decision) => {
    const text = message.trim();
    const needsText = decision === 'reject' || (decision === 'request_changes' && rejected.length === 0);
    if (needsText && text.length < 3) {
      return setProblem({ message: decision === 'reject' ? WHY_EMPTY : 'Escreva o que a pessoa precisa corrigir.' });
    }
    decide.mutate(decision);
  };
  const box3 = (code: Requirement, label: string) => (
    <CheckLine
      checked={confirmed.includes(code)}
      onChange={(event) => {
        setProblem({});
        setConfirmed(event.target.checked ? [...confirmed, code] : confirmed.filter((c) => c !== code));
      }}
    >
      {label}
    </CheckLine>
  );

  return (
    <section ref={box} aria-label="Decisão" className="mt-10 border-t-2 border-ink pt-6">
      {(status === 'approved' || status === 'rejected' || status === 'changes_requested') && <Decided file={file} />}
      {status !== 'approved' && courier && (
        <div className="mb-5">
          <h2 className="type-subheading">Confirme antes de aprovar</h2>
          <div className="mt-1">
            {box3('requirement.cnh_valid', 'A CNH está no prazo')}
            {expired && confirmed.includes('requirement.cnh_valid') && (
              <div className="mb-3 ml-9 max-w-[30rem]">
                <Field
                  name="onde-viu"
                  label="Onde você viu que a CNH vale"
                  hint={`A data digitada é ${isoToDate(license.cnh_expires_on)}.`}
                  error={problem.where ?? fieldError.note}
                >
                  <TextInput compact maxLength={500} value={where} onChange={(event) => setWhere(event.target.value)} />
                </Field>
              </div>
            )}
            {box3('requirement.ear', 'Vi a EAR na CNH')}
            {courseNotDone ? (
              <p className="flex items-start gap-3 py-2.5">
                <InfoIcon size={24} className="shrink-0" aria-hidden />A pessoa disse que ainda não fez o curso. Peça correção.
              </p>
            ) : (
              box3('requirement.course', 'Vi o curso em Cursos Especializados')
            )}
          </div>
        </div>
      )}
      {warnings.length > 0 && (
        <ul className="mb-5 flex flex-col gap-2">
          {warnings.map(({ code, message: warning }) => (
            <li key={code} className="flex items-start gap-2">
              <InfoIcon size={20} className="mt-0.5 shrink-0" aria-hidden />
              {warning}
            </li>
          ))}
        </ul>
      )}
      <div aria-live="polite">
        {status !== 'approved' &&
          (problem.blocked ? (
            <div className="mb-4">
              <FieldError>Ainda não dá para aprovar. Falta: {blockersText(blockers)}.</FieldError>
            </div>
          ) : (
            <p className="mb-4 max-w-[46rem]">
              {blockers.length > 0 ? `Falta para aprovar: ${blockersText(blockers)}.` : 'Nada falta para aprovar.'}
            </p>
          ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {status !== 'approved' && <Button onClick={() => open('approve')}>Aprovar cadastro</Button>}
        <Button tone="secondary" onClick={() => open('request_changes')}>
          Pedir correção
        </Button>
        {status !== 'rejected' && (
          <TextButton className="self-start text-danger sm:ml-3 sm:self-auto" onClick={() => open('reject')}>
            Recusar
          </TextButton>
        )}
      </div>
      {decide.isError && !fieldError.message && !fieldError.note && (
        <div className="mt-4">
          <StaleNotice error={decide.error} onReload={onReload} />
        </div>
      )}

      <ConfirmDialog
        open={asking === 'approve'}
        onClose={() => setAsking(null)}
        title={`Aprovar ${account.name}?`}
        description={`${firstName(account.name)} vai ver "Cadastro aprovado" no painel. Nada é enviado sozinho pelo WhatsApp.`}
        confirm="Aprovar cadastro"
        busy={decide.isPending}
        busyLabel="Aprovando"
        onConfirm={() => submit('approve')}
      />
      <ConfirmDialog
        open={asking === 'request_changes'}
        onClose={() => setAsking(null)}
        title={`Pedir correção para ${account.name}?`}
        description={`${rejected.length > 0 ? `Documentos recusados: ${rejected.map((d) => DOCUMENT_LABEL[d.kind]).join('; ')}. ` : ''}O cadastro sai da fila até a pessoa enviar de novo.`}
        confirm="Pedir correção"
        busy={decide.isPending}
        busyLabel="Enviando"
        onConfirm={() => submit('request_changes')}
      >
        <Field
          name="mensagem"
          label="Mensagem para a pessoa"
          hint={rejected.length > 0 ? 'Opcional. Ela já vai ver o motivo de cada documento.' : undefined}
          error={problem.message ?? fieldError.message}
        >
          <TextArea maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={asking === 'reject'}
        onClose={() => setAsking(null)}
        title={`Recusar o cadastro de ${account.name}?`}
        description="Falta de idade, EAR ou curso não é motivo de recusa: nesses casos, peça correção e o cadastro fica guardado."
        confirm="Recusar cadastro"
        tone="danger"
        busy={decide.isPending}
        busyLabel="Recusando"
        onConfirm={() => submit('reject')}
      >
        <Field group name="motivo-recusa" label="Motivo" error={rejection ? undefined : problem.message}>
          <Choice
            stacked
            name="motivo-recusa"
            options={(Object.keys(REJECTIONS) as (keyof typeof REJECTIONS)[]).map((value) => ({ value, label: REJECTIONS[value].label }))}
            value={rejection}
            onChange={(next) => {
              setProblem({});
              setRejection(next);
              setMessage(REJECTIONS[next].text);
            }}
          />
        </Field>
        {rejection === 'other' ? (
          <Field name="mensagem" label="Escreva o motivo" hint="A pessoa vai ler esse texto." error={problem.message ?? fieldError.message}>
            <TextArea rows={3} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} />
          </Field>
        ) : (
          rejection && <p>A pessoa vai ler este motivo: &quot;{message}&quot;</p>
        )}
      </ConfirmDialog>
    </section>
  );
}

const VERB = {
  registration_approved: 'aprovado',
  registration_changes_requested: 'devolvido para correção',
  registration_rejected: 'recusado',
} as const;

/** Depois da decisão: quem decidiu, a mensagem pronta e o próximo da fila. */
function Decided({ file }: { file: RegistrationFile }) {
  const { label, text, Icon } = STATUS[file.status];
  const event = file.events.find((e): e is typeof e & { action: keyof typeof VERB } => e.action in VERB);
  const next = useQuery({ queryKey: ['staff', 'oldest', 'next', file.id, file.version], queryFn: () => oldestWaiting(2), staleTime: 0 });
  const nextId = next.data?.items.find((row) => row.id !== file.id)?.id;
  const when = event && recentDay(event.created_at);
  return (
    <div className="mb-8 rounded-md bg-fill p-5" role="status">
      <p className={`flex items-start gap-2 font-semibold ${text}`}>
        <Icon size={22} weight="fill" className="mt-px shrink-0" aria-hidden />
        {event && when
          ? `Cadastro ${VERB[event.action]} por ${event.actor_name ?? 'equipe'} ${when === 'hoje' || when === 'ontem' ? when : `em ${when}`}, às ${clock(event.created_at)}`
          : label}
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <a
          href={whatsappLink(file.account.whatsapp, statusMessage(file))}
          target="_blank"
          rel="noreferrer"
          className={buttonClass('primary', 'compact')}
        >
          <WhatsappLogoIcon size={20} weight="bold" aria-hidden />
          Abrir WhatsApp com a mensagem
        </a>
        {nextId && (
          <ButtonLink tone="secondary" size="compact" href={`/equipe/cadastros/${nextId}`}>
            Próximo da fila
          </ButtonLink>
        )}
      </div>
      <p className="mt-3 text-small text-ink-2">O WhatsApp abre com o texto pronto. Falta você tocar em enviar.</p>
    </div>
  );
}
