'use client';

import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { saveSignupDraft } from '@/features/account/signup-draft';
import { ApiError, apiVoid } from '@/lib/api';
import { Button, ButtonLink } from '@/ui/button';
import { dropAllDrafts } from '@/ui/drafts';
import { ErrorNotice } from '@/ui/feedback';
import { Field } from '@/ui/field';
import { useApiForm } from '@/ui/form';
import { PasswordInput } from '@/ui/password-input';
import { StepFrame } from './step-frame';

const schema = z.object({ password: z.string().min(1, 'Digite sua senha atual.') });

export function DeletePage({ onDeleted }: { onDeleted: () => void }) {
  const client = useQueryClient();
  const form = useApiForm({
    schema,
    defaultValues: { password: '' },
    submit: async (body) => {
      await apiVoid('/v1/account/delete', { method: 'POST', body });
      onDeleted();
      dropAllDrafts();
      saveSignupDraft(null);
      client.removeQueries({ queryKey: ['registration'] });
      client.removeQueries({ queryKey: ['document'] });
    },
  });
  const failure = form.failure;
  const title =
    // Sem conexão não dá para dizer se apagou: o pedido pode ter chegado e a resposta não.
    failure instanceof ApiError && failure.status < 500
      ? undefined
      : 'Não conseguimos excluir agora. Seu cadastro continua igual. Tente de novo.';
  return (
    <StepFrame
      title="Excluir seu cadastro?"
      intro="Seus dados e os arquivos que você enviou são apagados. Não dá para desfazer. Para voltar, você faz um cadastro novo."
      back={{ href: '/painel', label: 'Seu cadastro' }}
    >
      <form method="post" onSubmit={form.onSubmit} noValidate className="flex flex-col gap-6">
        <Field name="password" label="Sua senha" error={form.errorOf('password')}>
          <PasswordInput autoComplete="current-password" enterKeyHint="go" {...form.register('password')} />
        </Field>
        {Boolean(failure) && <ErrorNotice error={failure} title={title} />}
        <div className="flex flex-col gap-3 sm:flex-row-reverse sm:justify-end">
          <Button type="submit" tone="danger" busy={form.busy} busyLabel="Excluindo">
            Excluir meu cadastro
          </Button>
          {!form.busy && (
            <ButtonLink href="/painel" tone="secondary">
              Manter meu cadastro
            </ButtonLink>
          )}
        </div>
      </form>
    </StepFrame>
  );
}
