'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { City } from '@/features/places/city';
import { CityInput } from '@/features/places/city-input';
import { isMobile } from '@/lib/checks';
import { maskPhone } from '@/lib/masks';
import { CITY_EMPTY } from '@/lib/rules';
import { Button, TextLink } from '@/ui/button';
import { Field, TextInput, fieldId } from '@/ui/field';
import { saveSignupDraft, signupDraft } from './signup-draft';

export const START_FIELD = fieldId('whatsapp');

/** Os dois campos da página inicial. Nada vai para o servidor aqui: a conta só nasce em "Crie sua conta". */
export function StartForm() {
  const router = useRouter();
  const [whatsapp, setWhatsapp] = useState(() => signupDraft()?.whatsapp ?? '');
  const [city, setCity] = useState<City | null>(() => signupDraft()?.city ?? null);
  const [shown, setShown] = useState({ whatsapp: false, city: false });

  const errors = {
    whatsapp: !whatsapp
      ? 'Digite seu WhatsApp com DDD.'
      : isMobile(whatsapp)
        ? undefined
        : 'Confira o WhatsApp. Ele tem DDD e 9 números, como (11) 98765-4321.',
    city: city ? undefined : CITY_EMPTY,
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShown({ whatsapp: true, city: true });
    if (errors.whatsapp || !city) return document.getElementById(fieldId(errors.whatsapp ? 'whatsapp' : 'city'))?.focus();
    saveSignupDraft({ whatsapp, city });
    router.push('/cadastro');
  };

  return (
    <form id="comecar" onSubmit={submit} noValidate className="flex w-full max-w-[480px] scroll-mt-4 flex-col gap-5">
      <Field name="whatsapp" label="WhatsApp com DDD" error={shown.whatsapp ? errors.whatsapp : undefined}>
        <TextInput
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          prefix="+55"
          mask={maskPhone}
          value={whatsapp}
          onChange={(event) => setWhatsapp(event.target.value)}
          onBlur={() => whatsapp && setShown((s) => ({ ...s, whatsapp: true }))}
        />
      </Field>
      <Field
        name="city"
        label="Cidade onde você quer trabalhar"
        hint="Escreva as primeiras letras e escolha na lista."
        error={shown.city ? errors.city : undefined}
      >
        <CityInput value={city} onChange={setCity} />
      </Field>
      <Button type="submit" className="mt-1 w-full">
        Começar cadastro
      </Button>
      <TextLink href="/entrar" className="self-start">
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
