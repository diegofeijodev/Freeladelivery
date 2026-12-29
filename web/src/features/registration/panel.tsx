'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';
import { useFlash } from '@/app/providers';
import { cityLabel } from '@/features/places/city';
import { sentOn } from '@/lib/dates';
import { maskPhone } from '@/lib/masks';
import { Button, ButtonLink, TextButton, TextLink } from '@/ui/button';
import { ErrorNotice } from '@/ui/feedback';
import { FlashLine } from '@/ui/flash';
import { CaretRightIcon, CheckCircleIcon, CircleDashedIcon, WarningCircleIcon } from '@/ui/icons';
import { STATUS, StatusBadge } from '@/ui/status-badge';
import { SupportButton } from '@/ui/support-button';
import {
  DOCUMENTS_OF,
  DOCUMENT_LABEL,
  STEP_LABEL,
  findDocument,
  isCourier,
  rejectedDocuments,
  rejectionText,
  type DocumentKind,
  type Pending,
  type Registration,
  type StepCode,
} from './codes';
import { change, useKeepRegistration } from './data';
import { resumePath, stepPath, stepsFor, type FormStep } from './steps';

const pathOf = (step: StepCode): string =>
  step === 'account' ? '/painel/conta' : step === 'documents' ? '/painel/documentos' : `${stepPath(step as FormStep)}?de=painel`;

export function Panel({ registration }: { registration: Registration }) {
  const { status } = registration;
  const editable = status !== 'rejected';
  const draft = status === 'draft';
  // No cadastro incompleto as etapas já estão na lista do que falta, com a situação de cada uma.
  const steps: StepCode[] = editable && !draft ? stepsFor(isCourier(registration)).filter((step) => step !== 'review') : ['account'];
  const showPending = status === 'submitted' || status === 'changes_requested';
  return (
    <main className="wrap grid gap-x-20 gap-y-12 pt-4 pb-16 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pt-8 lg:pb-24">
      <div className="min-w-0">
        <FlashLine />
        <Situation registration={registration} />
        {draft && <StepList registration={registration} />}
        {showPending && <PendingList registration={registration} />}
        {showPending && <AlreadyRight registration={registration} />}
      </div>
      <div className="flex flex-col gap-10 lg:pt-10">
        <section aria-labelledby="seu-cadastro">
          <h2 id="seu-cadastro" className="type-heading">
            {draft ? 'Seus dados de acesso' : 'Seu cadastro'}
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {steps.map((step) => (
              <li key={step}>
                <Link href={pathOf(step)} className="flex min-h-13 items-center justify-between gap-4 py-2 hover:underline">
                  {STEP_LABEL[step]}
                  <CaretRightIcon size={18} weight="bold" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {editable && <WarningsSwitch registration={registration} />}
        <section aria-labelledby="ajuda">
          <h2 id="ajuda" className="type-subheading mb-3">
            Precisa de ajuda?
          </h2>
          <SupportButton
            className="w-full"
            text="Oi, preciso de ajuda com meu cadastro no Freela Delivery. Meu nome é "
            whatsappLabel="Falar com a equipe"
          />
        </section>
        <TextLink href="/painel/excluir" className="self-start text-danger">
          Excluir meu cadastro
        </TextLink>
      </div>
    </main>
  );
}

/** O topo do painel: a situação é o título, e há no máximo um botão principal. */
function Situation({ registration }: { registration: Registration }) {
  const { status, decision_message, next_step, submitted_at, account } = registration;
  const rejected = rejectedDocuments(registration);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const top = (title: string, body: ReactNode, action?: ReactNode, badge = true) => (
    <section aria-label="Situação do cadastro">
      {badge && <StatusBadge status={status} className="mt-2" />}
      <h1 ref={heading} tabIndex={-1} className="type-title mt-3 flex items-center gap-2">
        {!badge && <WarningCircleIcon size={28} weight="fill" className={STATUS[status].text} aria-hidden />}
        {title}
      </h1>
      <div className="mt-3 flex max-w-[36rem] flex-col gap-3">{body}</div>
      {action && (
        <div className="mt-6 flex flex-col items-start gap-5 max-sm:[&>button]:w-full max-sm:[&>a:first-child]:w-full">{action}</div>
      )}
    </section>
  );
  const message = decision_message && <p className="whitespace-pre-line">{decision_message}</p>;
  const stillSaved = <p>O resto do seu cadastro continua salvo.</p>;

  switch (status) {
    case 'draft': {
      const started = next_step !== 'functions';
      return top(
        started ? 'Seu cadastro está salvo' : 'Sua conta está pronta',
        <>
          {started && <p>Você parou em &quot;{STEP_LABEL[next_step ?? 'review']}&quot;.</p>}
          <p>Para ver vaga, complete o cadastro. Depois a equipe confere e aprova.</p>
          <p>
            Ainda não abrimos vagas em {cityLabel(account.city)}.{' '}
            <Link href="/painel/conta" className="tap font-semibold whitespace-nowrap underline underline-offset-4">
              Mudar cidade
            </Link>
          </p>
        </>,
        <ButtonLink href={resumePath(next_step)}>{started ? 'Continuar cadastro' : 'Completar cadastro'}</ButtonLink>,
      );
    }
    case 'submitted': {
      const missing = registration.pending.some((p) => p.code.startsWith('document.'));
      const sent = submitted_at ? sentOn(submitted_at) : 'Enviado';
      return missing
        ? top(
            'Recebemos seu cadastro',
            <p>{sent}. Para a equipe aprovar, envie o que falta.</p>,
            <ButtonLink href="/painel/documentos">Enviar documentos</ButtonLink>,
          )
        : top('Recebemos seu cadastro', <p>{sent}. Você não precisa fazer nada agora.</p>);
    }
    case 'changes_requested': {
      const [firstRejected] = rejected;
      if (firstRejected) {
        const title = `Falta acertar ${rejected.length} ${rejected.length === 1 ? 'item' : 'itens'}`;
        const block = firstRejected.kind.startsWith('cnh') ? 'cnh' : firstRejected.kind;
        return top(
          title,
          <>
            {message}
            {stillSaved}
          </>,
          <ButtonLink href={`/painel/documentos#${block}`}>Corrigir agora</ButtonLink>,
        );
      }
      if (next_step === 'review' || next_step === null) {
        return top(
          'Precisa corrigir',
          <>
            {message}
            <p>Quando terminar de corrigir, toque em &quot;Enviar de novo&quot;.</p>
          </>,
          <SendAgain />,
          false,
        );
      }
      return top(
        'Precisa corrigir',
        <>
          {message}
          {stillSaved}
        </>,
        <>
          <ButtonLink href={pathOf(next_step)}>Corrigir agora</ButtonLink>
          {next_step === 'documents' && <SendAgain quiet />}
        </>,
        false,
      );
    }
    case 'approved':
      return account.whatsapp_opt_in
        ? top(
            'Cadastro aprovado',
            <p>
              Ainda não abrimos vagas em {cityLabel(account.city)}. Quando abrir, chamamos você no WhatsApp{' '}
              <span className="whitespace-nowrap">{maskPhone(account.whatsapp)}</span>.
            </p>,
            <ButtonLink href={pathOf('availability')}>Rever meus horários</ButtonLink>,
          )
        : top(
            'Cadastro aprovado',
            <p>Ainda não abrimos vagas em {cityLabel(account.city)}. Quer um aviso no WhatsApp quando abrir?</p>,
            <TurnOnWarnings />,
          );
    case 'rejected':
      return top(
        'Seu cadastro não foi aprovado',
        decision_message && <p className="whitespace-pre-line">Motivo: {decision_message}</p>,
        <SupportButton
          tone="primary"
          text="Oi, preciso de ajuda com meu cadastro no Freela Delivery. Meu nome é "
          whatsappLabel="Falar com a equipe"
        />,
      );
  }
}

/** O que falta para ver vaga, etapa por etapa. Quem diz o que está pronto é a API. */
function StepList({ registration }: { registration: Registration }) {
  const steps = registration.steps.filter(({ code }) => code !== 'account');
  // Sem a função, as outras etapas não abrem: elas mudam conforme o que a pessoa faz.
  const chose = registration.functions.length > 0;
  return (
    <section aria-labelledby="etapas" className="mt-12">
      <h2 id="etapas" className="type-heading">
        Falta para ver vaga
      </h2>
      <ol className="mt-3 divide-y divide-line">
        {steps.map(({ code, done }) => {
          const line = (
            <>
              {done ? (
                <CheckCircleIcon size={24} weight="fill" className="shrink-0 text-success" aria-hidden />
              ) : (
                <CircleDashedIcon size={24} className="shrink-0 text-ink-2" aria-hidden />
              )}
              <span className="min-w-0 flex-1 group-hover:underline">{code === 'review' ? 'Revisar e enviar' : STEP_LABEL[code]}</span>
              <span className="text-small text-ink-2">{done ? 'Pronto' : 'Falta'}</span>
            </>
          );
          return (
            <li key={code}>
              {chose || code === 'functions' ? (
                <Link href={stepPath(code as FormStep)} className="group flex min-h-14 items-center gap-3 py-2">
                  {line}
                  <CaretRightIcon size={18} weight="bold" className="shrink-0" aria-hidden />
                </Link>
              ) : (
                <div className="flex min-h-14 items-center gap-3 py-2">{line}</div>
              )}
            </li>
          );
        })}
      </ol>
      {!chose && (
        <p className="mt-3 text-ink-2">
          Comece por &quot;Sua função&quot;. As outras abrem depois. Quem é motoboy preenche também CNH e moto.
        </p>
      )}
    </section>
  );
}

/** O cadastro corrigido não volta sozinho para a fila: quem manda é a pessoa, quando terminar. */
function SendAgain({ quiet = false }: { quiet?: boolean }) {
  const keep = useKeepRegistration();
  const { say } = useFlash();
  const send = useMutation({
    mutationFn: async () => keep(await change('POST', 'submit')),
    onSuccess: () => say('Corrigido. A equipe vai conferir de novo.'),
  });
  return (
    <>
      {quiet ? (
        <TextButton onClick={() => !send.isPending && send.mutate()}>
          {send.isPending ? 'Enviando' : 'Enviar de novo assim mesmo'}
        </TextButton>
      ) : (
        <Button busy={send.isPending} busyLabel="Enviando" onClick={() => send.mutate()}>
          Enviar de novo
        </Button>
      )}
      {send.isError && <ErrorNotice error={send.error} />}
    </>
  );
}

function useOptIn() {
  const keep = useKeepRegistration();
  const { say } = useFlash();
  return useMutation({
    mutationFn: async (whatsapp_opt_in: boolean) => keep(await change('PATCH', 'account', { whatsapp_opt_in })),
    onSuccess: () => say('Alteração salva'),
  });
}

function TurnOnWarnings() {
  const optIn = useOptIn();
  return (
    <>
      <Button busy={optIn.isPending} busyLabel="Salvando" onClick={() => optIn.mutate(true)}>
        Quero receber avisos
      </Button>
      {optIn.isError && <ErrorNotice error={optIn.error} />}
    </>
  );
}

function WarningsSwitch({ registration }: { registration: Registration }) {
  const optIn = useOptIn();
  const on = optIn.isPending ? optIn.variables : registration.account.whatsapp_opt_in;
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => !optIn.isPending && optIn.mutate(!on)}
        className="flex min-h-13 w-full items-center justify-between gap-4 text-left"
      >
        <span className="font-semibold">Avisos de vaga no WhatsApp</span>
        <span className="flex items-center gap-2">
          <span className="text-small text-ink-2">{on ? 'Ligado' : 'Desligado'}</span>
          <span aria-hidden className={`relative h-7 w-12 rounded-full border-[1.5px] border-ink ${on ? 'bg-brand' : 'bg-paper'}`}>
            <span
              className={`absolute top-[3px] left-[3px] size-[19px] rounded-full bg-ink transition-transform duration-(--time-swap) ease-ui motion-reduce:transition-none ${on ? 'translate-x-5' : ''}`}
            />
          </span>
        </span>
      </button>
      {optIn.isError && <ErrorNotice error={optIn.error} className="mt-2" />}
    </div>
  );
}

const COURSE_SP = 'https://servicos.sp.gov.br/fcarta/6E490101-A464-4F6A-B120-34A574FAD77D';

/** Nome do item, texto de como resolver e o caminho para resolver. A frase de "como resolver" vem da API. */
function describePending(pending: Pending, registration: Registration): { title: string; link: { label: string; href: string } | null } {
  const { code, state } = pending;
  const license = pathOf('license');
  const documentLink = (label: string, block: string) => ({ label, href: `/painel/documentos#${block}` });
  const replace = (kind: DocumentKind) =>
    findDocument(registration, kind)?.mime_type === 'application/pdf' ? 'Trocar arquivo' : 'Trocar foto';
  switch (code) {
    case 'requirement.min_age':
      return { title: 'Ter 21 anos', link: { label: 'Mudar função', href: pathOf('functions') } };
    case 'requirement.cnh_category_a':
      return { title: 'CNH na categoria A', link: { label: 'Corrigir categoria', href: license } };
    case 'requirement.category_a_two_years':
      return { title: '2 anos de CNH na categoria A', link: null };
    case 'requirement.ear':
      return { title: 'EAR na CNH', link: { label: 'Já tenho a EAR', href: `${license}#campo-ear` } };
    case 'requirement.course':
      return registration.license?.course_status === 'awaiting_exam'
        ? { title: 'Prova do curso de motofrete', link: { label: 'Já passei na prova', href: `${license}#campo-course_status` } }
        : { title: 'Curso de motofrete', link: { label: 'Já fiz o curso', href: `${license}#campo-course_status` } };
    case 'document.face_photo':
      return { title: DOCUMENT_LABEL.face_photo, link: documentLink(state === 'rejected' ? 'Trocar foto' : 'Enviar foto', 'face_photo') };
    case 'document.cnh':
      return { title: 'CNH', link: documentLink(state === 'rejected' ? 'Trocar' : 'Enviar CNH', 'cnh') };
    case 'document.crlv':
      return { title: DOCUMENT_LABEL.crlv, link: documentLink(state === 'rejected' ? replace('crlv') : 'Enviar documento', 'crlv') };
    case 'document.course_proof':
      return {
        title: DOCUMENT_LABEL.course_proof,
        link: documentLink(state === 'rejected' ? replace('course_proof') : 'Enviar comprovante', 'course_proof'),
      };
    default:
      return { title: STEP_LABEL[pending.step], link: { label: 'Preencher', href: pathOf(pending.step) } };
  }
}

function PendingList({ registration }: { registration: Registration }) {
  const { pending, personal } = registration;
  if (pending.length === 0) return null;
  const inSp = personal?.address.city.state === 'SP';
  return (
    <section aria-labelledby="falta" className="mt-12">
      <h2 id="falta" className="type-heading">
        Falta para ser aprovado
      </h2>
      <ul className="mt-5 flex flex-col gap-6">
        {pending.map((item) => {
          const { title, link } = describePending(item, registration);
          const rejected = item.state === 'rejected';
          const Icon = rejected ? WarningCircleIcon : CircleDashedIcon;
          const sides = item.code === 'document.cnh' && rejected && !findDocument(registration, 'cnh_digital');
          return (
            <li key={item.code} className="flex gap-3">
              <Icon
                size={24}
                weight={rejected ? 'fill' : 'regular'}
                className={`shrink-0 ${rejected ? 'text-warning' : 'text-ink-2'}`}
                aria-hidden
              />
              <div className="min-w-0">
                <h3 className="font-semibold">{title}</h3>
                {sides ? (
                  <CnhSides registration={registration} />
                ) : (
                  <p className="max-w-[34rem]">{rejected ? reasonOf(item, registration) : item.message}</p>
                )}
                {item.code === 'requirement.course' && registration.license?.course_status === 'not_done' && inSp && (
                  <a href={COURSE_SP} target="_blank" rel="noreferrer" className="tap mt-1 block w-fit underline underline-offset-4">
                    O Detran-SP tem curso gratuito pela internet.
                  </a>
                )}
                {link && !sides && (
                  <TextLink href={link.href} className="mt-2">
                    {link.label}
                  </TextLink>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const reasonOf = ({ code, message }: Pending, registration: Registration): string => {
  const document = registration.documents.find((d) => d.status === 'rejected' && DOCUMENTS_OF[code]?.includes(d.kind));
  return document ? rejectionText(document.kind, document.reject_reason, document.note) : message;
};

/** Frente e verso em linha de árvore: um pode estar certo e o outro não. */
function CnhSides({ registration }: { registration: Registration }) {
  return (
    <ul className="mt-2 flex flex-col gap-4 pl-5">
      {(['cnh_front', 'cnh_back'] as const).map((kind) => {
        const document = findDocument(registration, kind);
        const name = kind === 'cnh_front' ? 'Frente' : 'Verso';
        return (
          <li
            key={kind}
            className="relative before:absolute before:-top-5 before:-left-5 before:h-8 before:w-3.5 before:rounded-bl-sm before:border-b-2 before:border-l-2 before:border-ink first:before:-top-2 first:before:h-5"
          >
            {document?.status === 'rejected' ? (
              <>
                <p className="font-semibold">{name}</p>
                <p className="max-w-[32rem]">{rejectionText(kind, document.reject_reason, document.note)}</p>
                <TextLink href="/painel/documentos#cnh" className="mt-1">
                  Trocar foto
                </TextLink>
              </>
            ) : (
              <p>{!document ? `${name}, falta enviar` : document.status === 'accepted' ? `${name}, conferido` : `${name}, enviado`}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function AlreadyRight({ registration }: { registration: Registration }) {
  const right = registration.documents.filter((d) => d.status === 'accepted');
  const cnhOpen = registration.pending.some((p) => p.code === 'document.cnh');
  const names = right.filter((d) => !cnhOpen || !d.kind.startsWith('cnh')).map((d) => DOCUMENT_LABEL[d.kind]);
  if (names.length === 0) return null;
  return (
    <section aria-labelledby="certo" className="mt-10">
      <h2 id="certo" className="type-subheading">
        Já está certo
      </h2>
      <ul className="mt-2 flex flex-col gap-1.5">
        {names.map((name) => (
          <li key={name} className="flex items-center gap-2">
            <CheckCircleIcon size={20} weight="fill" className="shrink-0 text-success" aria-hidden />
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}
