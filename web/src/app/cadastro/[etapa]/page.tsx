import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { STEP_LABEL } from '@/features/registration/codes';
import { StepPage } from '@/features/registration/step-page';
import { stepOfSlug } from '@/features/registration/steps';

interface Props {
  params: Promise<{ etapa: string }>;
  searchParams: Promise<{ de?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const step = stepOfSlug((await params).etapa);
  return step ? { title: STEP_LABEL[step] } : {};
}

export default async function RegistrationStepPage({ params, searchParams }: Props) {
  const step = stepOfSlug((await params).etapa);
  if (!step) notFound();
  const { de } = await searchParams;
  return <StepPage step={step} from={typeof de === 'string' ? de : null} />;
}
