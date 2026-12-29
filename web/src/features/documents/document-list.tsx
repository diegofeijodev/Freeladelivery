'use client';

import { useState, type ReactNode } from 'react';
import { asksCourseProof, findDocument, isCourier, type Registration } from '@/features/registration/codes';
import { Choice } from '@/ui/choice';
import { Field } from '@/ui/field';
import { DocumentUpload } from './upload';

interface Props {
  registration: Registration;
  beforeChange: () => Promise<boolean>;
  detailed?: boolean;
}

function Block({ id, title, hint, children }: { id: string; title: string; hint: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-label={title} className="scroll-mt-4 rounded-card border border-line-field p-5">
      <h2 className="type-subheading">{title}</h2>
      <div className="mt-1 mb-4 text-small text-ink-2">{hint}</div>
      {children}
    </section>
  );
}

/** Os blocos de documento desta pessoa. Iguais na etapa "Documentos" e no painel; no painel mostram também a conferência. */
export function DocumentList(props: Props) {
  const { registration, detailed } = props;
  return (
    <div className={detailed ? 'grid items-start gap-4 lg:grid-cols-2' : 'flex flex-col gap-4'}>
      <Block
        id="face_photo"
        title="Foto do rosto"
        hint={`De frente, com luz. Sem boné, capacete ou óculos escuros. Uma pessoa da equipe ${isCourier(registration) ? 'compara com a foto da CNH' : 'confere'}. Não usamos reconhecimento facial.`}
      >
        <DocumentUpload kind="face_photo" {...props} />
      </Block>
      {isCourier(registration) && (
        <>
          <CnhBlock {...props} />
          <Block id="crlv" title="Documento da moto (CRLV)" hint="O deste ano. Serve o PDF ou uma foto.">
            <DocumentUpload kind="crlv" {...props} />
          </Block>
          {asksCourseProof(registration) && (
            <Block
              id="course_proof"
              title="Comprovante do curso"
              hint={'A tela "Cursos Especializados" do aplicativo CNH do Brasil. Se ainda não aparece lá, envie o certificado.'}
            >
              <DocumentUpload kind="course_proof" {...props} />
            </Block>
          )}
        </>
      )}
    </div>
  );
}

function CnhBlock(props: Props) {
  const { registration } = props;
  const hasPhoto = Boolean(findDocument(registration, 'cnh_front') ?? findDocument(registration, 'cnh_back'));
  const [mode, setMode] = useState<'pdf' | 'photo'>(hasPhoto ? 'photo' : 'pdf');
  return (
    <section id="cnh" aria-label="CNH" className="scroll-mt-4 rounded-card border border-line-field p-5">
      <Field group name="cnh-mode" label={<span className="type-subheading">CNH</span>}>
        <Choice
          name="cnh-mode"
          options={[
            { value: 'pdf', label: 'Tenho o PDF' },
            { value: 'photo', label: 'Vou tirar foto' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </Field>
      {mode === 'pdf' ? (
        <>
          <p className="mt-3 mb-4 text-small text-ink-2">É o melhor jeito, porque já sai legível.</p>
          <DocumentUpload kind="cnh_digital" {...props} />
          <details className="mt-4">
            <summary className="tap w-fit cursor-pointer font-semibold underline underline-offset-4">Como baixar o PDF</summary>
            <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5">
              <li>Abra o aplicativo CNH do Brasil e entre com sua conta gov.br.</li>
              <li>Toque em &quot;Condutor&quot; e depois em &quot;Habilitação&quot;.</li>
              <li>Toque em &quot;Exportar&quot; e confirme.</li>
              <li>Volte aqui e toque em &quot;Escolher PDF&quot;.</li>
            </ol>
          </details>
        </>
      ) : (
        <>
          <p className="mt-3 mb-4 text-small text-ink-2">
            Tire da capa plástica e ponha em cima de uma mesa. Os quatro cantos precisam aparecer.
          </p>
          <ul className="relative flex flex-col gap-6 pl-6">
            {(['cnh_front', 'cnh_back'] as const).map((kind) => (
              <li
                key={kind}
                className="relative before:absolute before:-top-6 before:-left-6 before:h-[2.2rem] before:w-4 before:rounded-bl-sm before:border-b-2 before:border-l-2 before:border-ink first:before:-top-2 first:before:h-5"
              >
                <DocumentUpload kind={kind} title={kind === 'cnh_front' ? 'Frente' : 'Verso'} {...props} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
