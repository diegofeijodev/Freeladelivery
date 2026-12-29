'use client';

import { useRouter } from 'next/navigation';
import { useFlash } from '@/app/providers';
import { DocumentList } from '@/features/documents/document-list';
import { Button, TextLink } from '@/ui/button';
import { isCourier } from '../codes';
import { useReopenWarning } from '../reopen';
import { StepFrame, backOf, type StepProps } from '../step-frame';
import { stepPath } from '../steps';

export function DocumentsStep(props: StepProps) {
  const { registration, origin } = props;
  const router = useRouter();
  const { say } = useFlash();
  const reopen = useReopenWarning(registration.status === 'approved');
  return (
    <StepFrame
      step={{ code: 'documents', courier: isCourier(registration) }}
      title="Seus documentos"
      intro="Só a equipe do Freela Delivery abre estes arquivos, para conferir seu cadastro."
      back={backOf('documents', origin, registration)}
    >
      {!registration.steps.find(({ code }) => code === 'documents')?.done && (
        <TextLink href={stepPath('review')} className="mb-6">
          Enviar depois
        </TextLink>
      )}
      <DocumentList registration={registration} beforeChange={() => reopen.ask(true)} />
      <Button
        className="mt-8 w-full sm:w-auto"
        onClick={() => {
          if (registration.documents.length > 0) say('Salvo');
          router.push(stepPath('review'));
        }}
      >
        Salvar e continuar
      </Button>
      {reopen.dialog}
    </StepFrame>
  );
}
