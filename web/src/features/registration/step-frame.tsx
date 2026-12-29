'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useFlash } from '@/app/providers';
import { BackLink, Button } from '@/ui/button';
import { ConfirmDialog } from '@/ui/dialog';
import { dropDraft } from '@/ui/drafts';
import { ErrorNotice } from '@/ui/feedback';
import { FlashLine } from '@/ui/flash';
import { ErrorSummary } from '@/ui/form';
import { STEP_LABEL, isCourier, type Registration, type StepCode } from './codes';
import { change, useKeepRegistration } from './data';
import { useReopenWarning } from './reopen';
import { nextStep, previousPath, stepCount, stepPath, type FormStep, type Origin } from './steps';

export interface StepProps {
  registration: Registration;
  origin: Origin;
}

interface FrameProps {
  /** "Etapa 4 de 8: CNH e moto". Fora do cadastro não há contagem. */
  step?: { code: StepCode; courier: boolean };
  title: string;
  intro?: ReactNode;
  back: { href: string; label: string };
  /** Há campo mudado e não salvo: pergunta antes de sair. */
  dirty?: boolean;
  /** Confirmou que quer sair sem salvar. */
  onLeave?: () => void;
  aside?: ReactNode;
  children: ReactNode;
}

/** Moldura das etapas e das telas do painel: voltar, aviso de salvo, título com foco e coluna de ajuda no computador. */
export function StepFrame({ step, title, intro, back, dirty = false, onLeave, aside, children }: FrameProps) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  // Recarregar ou fechar a aba perde o rascunho, que só vive na memória. No iPhone o navegador pode não perguntar.
  useEffect(() => {
    if (!dirty) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [dirty]);
  const label = step && STEP_LABEL[step.code];
  return (
    <main className="wrap grid gap-x-16 pt-5 pb-16 lg:grid-cols-[minmax(0,35rem)_20rem] lg:justify-center lg:pt-10 lg:pb-24">
      <div className="mb-6 flex items-center justify-between gap-4 lg:col-span-2">
        <BackLink
          href={back.href}
          onClick={(event) => {
            if (!dirty) return;
            event.preventDefault();
            setLeaving(true);
          }}
        >
          {back.label}
        </BackLink>
        <FlashLine />
      </div>
      <div className="min-w-0">
        {label && step && (
          <p className="mb-1 text-small text-ink-2">
            {stepCount(step.code, step.courier)}: {step.code === 'license' ? label : label.toLowerCase().replace('pix', 'Pix')}
          </p>
        )}
        <h1 ref={heading} tabIndex={-1} className="type-title">
          {title}
        </h1>
        {intro && <div className="mt-2 text-ink-2">{intro}</div>}
        <div className="mt-8">{children}</div>
      </div>
      {aside && <aside className="mt-28 max-lg:hidden">{aside}</aside>}
      <ConfirmDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        onConfirm={() => {
          onLeave?.();
          router.push(back.href);
        }}
        title="Sair sem salvar esta etapa?"
        description="O que você mudou aqui vai ser perdido. As outras etapas estão salvas."
        confirm="Sair sem salvar"
        cancel="Continuar aqui"
      />
    </main>
  );
}

/** De onde veio, para onde volta. */
export const backOf = (step: FormStep, origin: Origin, registration: Registration) =>
  origin === 'painel'
    ? { href: '/painel', label: 'Seu cadastro' }
    : origin === 'revisao'
      ? { href: stepPath('review'), label: 'Revisão' }
      : { href: previousPath(step, isCourier(registration)), label: 'Voltar' };

/** Uma etapa de uma pessoa. Quem entrar depois na mesma aba não vê o que a outra digitou. */
export const draftKey = (step: FormStep, { id }: Pick<Registration, 'id'>) => `${id}:${step}`;

/** Salva a etapa e abre a próxima, ou volta para o painel ou para a revisão. */
export function useSaveStep(step: FormStep, { registration, origin }: StepProps) {
  const router = useRouter();
  const keep = useKeepRegistration();
  const { say } = useFlash();
  const reopen = useReopenWarning(registration.status === 'approved');
  const save = async (path: string, body: unknown, reopens = true) => {
    if (!(await reopen.ask(reopens))) return;
    const saved = keep(await change('PUT', path, body));
    dropDraft(draftKey(step, registration));
    say(origin === 'painel' ? 'Alteração salva' : 'Salvo');
    router.push(origin === 'painel' ? '/painel' : origin === 'revisao' ? stepPath('review') : stepPath(nextStep(step, isCourier(saved))));
  };
  return { save, dialog: reopen.dialog };
}

interface StepFormProps extends StepProps {
  step: FormStep;
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  form: {
    onSubmit: (event: FormEvent) => void;
    busy: boolean;
    failure: unknown;
    summary: Parameters<typeof ErrorSummary>[0]['summary'];
    formState: { isDirty: boolean };
  };
  dialog: ReactNode;
  children: ReactNode;
}

export function StepForm({ step, registration, origin, title, intro, aside, form, dialog, children }: StepFormProps) {
  return (
    <StepFrame
      step={{ code: step, courier: isCourier(registration) }}
      title={title}
      intro={intro}
      aside={aside}
      back={backOf(step, origin, registration)}
      dirty={form.formState.isDirty && !form.busy}
      onLeave={() => dropDraft(draftKey(step, registration))}
    >
      <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
        <ErrorSummary summary={form.summary} />
        {children}
        {Boolean(form.failure) && <ErrorNotice error={form.failure} />}
        <Button type="submit" busy={form.busy} busyLabel="Salvando" className="mt-2 w-full sm:w-auto sm:self-start">
          {origin === 'cadastro' ? 'Salvar e continuar' : 'Salvar alteração'}
        </Button>
      </form>
      {dialog}
    </StepFrame>
  );
}
