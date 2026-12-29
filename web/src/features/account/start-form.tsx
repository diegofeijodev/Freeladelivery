'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { isMobile } from '@/lib/checks';
import { maskPhone } from '@/lib/masks';
import { Button, TextLink } from '@/ui/button';
import { Field, TextInput, fieldId } from '@/ui/field';
import { saveSignupWhatsapp, signupWhatsapp } from './signup-draft';

export const START_FIELD = fieldId('whatsapp');

/** O único campo da capa. Nada vai para o servidor aqui: a conta só nasce em "Crie sua conta". */
export function StartForm() {
  const router = useRouter();
  const [whatsapp, setWhatsapp] = useState(() => signupWhatsapp() ?? '');
  const [shown, setShown] = useState(false);
  const [announced, setAnnounced] = useState('');
  const error = !whatsapp
    ? 'Digite seu WhatsApp com DDD.'
    : isMobile(whatsapp)
      ? undefined
      : 'Confira o WhatsApp. Ele tem DDD e 9 números, como (11) 98765-4321.';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShown(true);
    if (error) {
      // Com "Ir" no teclado o foco já está no campo, e o leitor de tela não diria nada.
      setAnnounced(error);
      return document.getElementById(START_FIELD)?.focus();
    }
    saveSignupWhatsapp(whatsapp);
    router.push('/cadastro');
  };

  return (
    <form id="comecar" onSubmit={submit} noValidate className="w-full max-w-[500px]">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Field name="whatsapp" label="Seu WhatsApp com DDD" error={shown ? error : undefined} className="min-w-0 flex-1">
          <TextInput
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="go"
            prefix="+55"
            mask={maskPhone}
            value={whatsapp}
            onChange={(event) => {
              setWhatsapp(event.target.value);
              setAnnounced('');
            }}
            onBlur={() => whatsapp && setShown(true)}
          />
        </Field>
        {/* 2rem é a altura do rótulo com o espaço: o botão fica na linha do campo, com ou sem erro embaixo. */}
        <Button type="submit" className="sm:mt-8 sm:self-start">
          Começar cadastro
        </Button>
      </div>
      <span role="alert" className="sr-only">
        {announced}
      </span>
      <p className="mt-3">Cadastro aberto. As vagas abrem depois, cidade por cidade.</p>
      <TextLink href="/entrar" className="mt-4 sm:hidden">
        Já tenho conta
      </TextLink>
    </form>
  );
}

/** O botão do fim da página volta ao formulário com o cursor no lugar certo. Se já estiver preenchido, envia. */
export function StartAgain() {
  const go = () => {
    const form = document.getElementById('comecar') as HTMLFormElement | null;
    const field = document.getElementById(START_FIELD) as HTMLInputElement | null;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (field?.value) form?.requestSubmit();
    else {
      form?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      field?.focus({ preventScroll: true });
    }
  };
  return (
    <Button className="w-full sm:w-auto" onClick={go}>
      Começar cadastro
    </Button>
  );
}
