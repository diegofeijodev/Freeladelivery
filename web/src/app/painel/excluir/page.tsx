'use client';

import { useState } from 'react';
import { ProfessionalArea } from '@/features/registration/area';
import { DeletePage } from '@/features/registration/delete-page';
import { ButtonLink } from '@/ui/button';
import { SplitPage } from '@/ui/split-page';

export default function DeleteRoute() {
  const [deleted, setDeleted] = useState(false);
  if (deleted) {
    return (
      <SplitPage>
        <div className="flex flex-col items-start gap-5" role="status">
          <h1 className="type-title">Cadastro excluído</h1>
          <p>Seus dados e arquivos foram apagados.</p>
          {/* Carrega a página do zero: nada da conta apagada fica na memória. */}
          <ButtonLink href="/" onClick={(event) => (event.preventDefault(), window.location.assign('/'))}>
            Voltar ao início
          </ButtonLink>
        </div>
      </SplitPage>
    );
  }
  return <ProfessionalArea>{() => <DeletePage onDeleted={() => setDeleted(true)} />}</ProfessionalArea>;
}
