'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { cityLabel } from '@/features/places/city';
import { ApiError } from '@/lib/api';
import { maskPhone } from '@/lib/masks';
import { Button, TextLink } from '@/ui/button';
import { ErrorNotice } from '@/ui/feedback';
import { CheckCircleIcon, CircleDashedIcon } from '@/ui/icons';
import { STEP_LABEL, asksCourseProof, findDocument, isCourier, type Registration, type StepCode } from '../codes';
import { change, useKeepRegistration } from '../data';
import { cnhLines, functionNames, motorcycleLines, payoutLines, personalLines, slotLines } from '../describe';
import { StepFrame, type StepProps } from '../step-frame';
import { stepPath, stepsFor, type FormStep } from '../steps';

const editPath = (step: StepCode) => (step === 'account' ? '/painel/conta?de=revisao' : `${stepPath(step as FormStep)}?de=revisao`);

export function ReviewStep({ registration }: StepProps) {
  const router = useRouter();
  const keep = useKeepRegistration();
  const courier = isCourier(registration);
  const isDone = (step: StepCode) => registration.steps.find(({ code }) => code === step)?.done ?? false;
  const steps = stepsFor(courier).filter((step) => step !== 'review');
  const missing = steps.find((step) => step !== 'documents' && !isDone(step));

  const send = useMutation({
    mutationFn: async () => keep(await change('POST', 'submit')),
    onSuccess: () => router.push('/painel'),
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'REGISTRATION_INCOMPLETE' && missing) router.push(editPath(missing));
    },
  });

  return (
    <StepFrame
      step={{ code: 'review', courier }}
      title="Confira e envie"
      back={{ href: stepPath('documents'), label: 'Voltar' }}
      aside={
        <div className="rounded-md bg-fill p-4">
          <p className="font-semibold">O que acontece depois</p>
          <p className="mt-1">A equipe confere seus documentos. Você acompanha pelo painel.</p>
        </div>
      }
    >
      <div className="divide-y divide-line">
        {steps.map((step) => {
          const filled = isDone(step);
          const action = step === 'documents' ? (filled ? 'Alterar' : 'Enviar') : filled ? 'Alterar' : 'Preencher';
          return (
            <section key={step} aria-label={STEP_LABEL[step]} className="py-5 first:pt-0">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="type-subheading">{STEP_LABEL[step]}</h2>
                <TextLink href={editPath(step)} aria-label={`${action}: ${STEP_LABEL[step]}`}>
                  {action}
                </TextLink>
              </div>
              <div className="mt-2">
                {filled || step === 'documents' ? (
                  <Content step={step} registration={registration} />
                ) : (
                  <p className="font-semibold text-danger">Falta preencher</p>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {!isDone('documents') && <p className="mt-2 mb-6">Você pode enviar o cadastro agora. A aprovação só sai com os documentos.</p>}
      {send.isError && <ErrorNotice error={send.error} className="mb-4" />}
      <Button
        className="mt-2 w-full sm:w-auto"
        busy={send.isPending}
        busyLabel="Enviando"
        onClick={() => (missing ? router.push(editPath(missing)) : send.mutate())}
      >
        Enviar cadastro
      </Button>
    </StepFrame>
  );
}

const Lines = ({ lines }: { lines: [string, string][] }) => (
  <dl className="flex flex-col gap-1.5">
    {lines.map(([label, value]) => (
      <div key={label} className="flex flex-wrap gap-x-2">
        <dt className="text-ink-2">{label}</dt>
        <dd className="min-w-0 break-words">{value}</dd>
      </div>
    ))}
  </dl>
);

function Content({ step, registration }: { step: StepCode; registration: Registration }): ReactNode {
  const { account, availability } = registration;
  switch (step) {
    case 'account':
      return [account.name, maskPhone(account.whatsapp), account.email, cityLabel(account.city)].map((line) => (
        <p key={line} className="break-words">
          {line}
        </p>
      ));
    case 'functions':
      return <p>{functionNames(registration.functions)}</p>;
    case 'personal':
      return <Lines lines={personalLines(registration)} />;
    case 'license':
      return <Lines lines={[...cnhLines(registration), ...motorcycleLines(registration)]} />;
    case 'availability':
      return (
        <>
          {slotLines(availability?.slots ?? []).map((line) => (
            <p key={line}>{line}</p>
          ))}
          {availability?.radius_km && <p>Entrega até {availability.radius_km}&nbsp;km</p>}
        </>
      );
    case 'payout':
      return <Lines lines={payoutLines(registration)} />;
    default:
      return <DocumentLines registration={registration} />;
  }
}

function DocumentLines({ registration }: { registration: Registration }) {
  const cnh = Boolean(
    findDocument(registration, 'cnh_digital') ?? (findDocument(registration, 'cnh_front') && findDocument(registration, 'cnh_back')),
  );
  const items = [
    { name: 'Foto do rosto', sent: Boolean(findDocument(registration, 'face_photo')) },
    ...(isCourier(registration)
      ? [
          { name: 'CNH', sent: cnh },
          { name: 'Documento da moto (CRLV)', sent: Boolean(findDocument(registration, 'crlv')) },
        ]
      : []),
    ...(asksCourseProof(registration) ? [{ name: 'Comprovante do curso', sent: Boolean(findDocument(registration, 'course_proof')) }] : []),
  ];
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map(({ name, sent }) => (
        <li key={name} className="flex items-center gap-2">
          {sent ? (
            <CheckCircleIcon size={20} weight="fill" className="shrink-0 text-success" aria-hidden />
          ) : (
            <CircleDashedIcon size={20} className="shrink-0 text-ink-2" aria-hidden />
          )}
          {sent ? name : `${name}, falta enviar`}
        </li>
      ))}
    </ul>
  );
}
