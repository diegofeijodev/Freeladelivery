'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ComponentType } from 'react';
import { ProfessionalArea } from './area';
import { isCourier, type Registration } from './codes';
import type { StepProps } from './step-frame';
import { stepPath, type FormStep, type Origin } from './steps';
import { AvailabilityStep } from './steps/availability-step';
import { DocumentsStep } from './steps/documents-step';
import { FunctionsStep } from './steps/functions-step';
import { LicenseStep } from './steps/license-step';
import { PayoutStep } from './steps/payout-step';
import { PersonalStep } from './steps/personal-step';
import { ReviewStep } from './steps/review-step';

const SCREEN: Record<FormStep, ComponentType<StepProps>> = {
  functions: FunctionsStep,
  personal: PersonalStep,
  license: LicenseStep,
  availability: AvailabilityStep,
  payout: PayoutStep,
  documents: DocumentsStep,
  review: ReviewStep,
};

/** Endereço que não serve para este cadastro agora. Devolve para onde ir. */
function detour(step: FormStep, { status, functions }: Registration): string | null {
  if (status === 'rejected') return '/painel';
  if (status !== 'draft' && step === 'documents') return '/painel/documentos';
  if (status !== 'draft' && step === 'review') return '/painel';
  if (step !== 'functions' && functions.length === 0) return stepPath('functions');
  if (step === 'license' && !isCourier({ functions })) return stepPath('availability');
  return null;
}

function Screen({ step, from, registration }: { step: FormStep; from: string | null; registration: Registration }) {
  const router = useRouter();
  const target = detour(step, registration);
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);
  if (target) return null;
  // Cadastro já enviado é sempre edição pelo painel, mesmo que a pessoa tenha aberto o endereço direto.
  const origin: Origin = registration.status !== 'draft' ? 'painel' : from === 'revisao' ? 'revisao' : 'cadastro';
  const Step = SCREEN[step];
  return <Step registration={registration} origin={origin} />;
}

export function StepPage({ step, from }: { step: FormStep; from: string | null }) {
  return <ProfessionalArea key={step}>{(registration) => <Screen step={step} from={from} registration={registration} />}</ProfessionalArea>;
}
