'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { isMobile } from '@/lib/checks';
import { digits, maskCep, maskPhone } from '@/lib/masks';
import { CEP_SHORT } from '@/lib/rules';
import { Button, TextButton, TextLink } from '@/ui/button';
import { Field, TextInput, fieldId } from '@/ui/field';
import { saveSignupDraft, signupDraft } from './signup-draft';

type Ask = 'whatsapp' | 'cep';

const errorOf = (ask: Ask, typed: string): string | undefined => {
  if (ask === 'cep') return digits(typed).length === 8 ? undefined : CEP_SHORT;
  if (!typed) return 'Digite seu WhatsApp com DDD.';
  return isMobile(typed) ? undefined : 'Confira o WhatsApp. Ele tem DDD e 9 números, como (11) 98765-4321.';
};

/** A pergunta do CEP ganha um lugar no histórico: o botão voltar do celular volta para o WhatsApp em vez de sair do site. */
const atCep = () => (window.history.state as { ask?: Ask } | null)?.ask === 'cep';

/** Uma pergunta por vez, no mesmo lugar da capa. Nada vai para o servidor aqui: a conta só nasce em "Crie sua conta". */
export function StartForm() {
  const router = useRouter();
  const [typed, setTyped] = useState(() => signupDraft() ?? { whatsapp: '', cep: '' });
  // Voltou de "Crie sua conta". Ao recarregar a página o rascunho some, e a primeira pergunta é a do WhatsApp.
  const [ask, setAsk] = useState<Ask>(() => (signupDraft() && atCep() ? 'cep' : 'whatsapp'));
  /** Trocou de pergunta: o cursor vai junto. Na abertura da página, não. */
  const [moved, setMoved] = useState(false);
  const [shown, setShown] = useState(false);
  const [announced, setAnnounced] = useState('');
  const error = errorOf(ask, typed[ask]);

  const go = useCallback((next: Ask) => {
    setAsk(next);
    setMoved(true);
    setShown(false);
    setAnnounced('');
  }, []);
  const answered = isMobile(typed.whatsapp);
  useEffect(() => {
    const follow = () => go(atCep() && answered ? 'cep' : 'whatsapp');
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, [answered, go]);
  const changedAt = useRef(0);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // O segundo toque de um toque duplo cai na pergunta seguinte, ainda vazia.
    if (ask === 'cep' && !typed.cep && event.timeStamp - changedAt.current < 500) {
      return document.getElementById(fieldId('cep'))?.focus();
    }
    if (error) {
      setShown(true);
      // Com "Ir" no teclado o foco já está no campo, e o leitor de tela não diria nada.
      setAnnounced(error);
      return document.getElementById(fieldId(ask))?.focus();
    }
    // Guarda já no WhatsApp: "Cadastre-se", no topo, também leva o número para "Crie sua conta".
    saveSignupDraft(typed);
    if (ask === 'cep') return router.push('/cadastro');
    if (!atCep()) window.history.pushState({ ask: 'cep' }, '');
    changedAt.current = event.timeStamp;
    go('cep');
  };
  const input = {
    enterKeyHint: 'go',
    autoFocus: moved,
    value: typed[ask],
    onChange: (event) => {
      setTyped({ ...typed, [ask]: event.target.value });
      setAnnounced('');
    },
    onBlur: () => typed[ask] && setShown(true),
  } satisfies Partial<Parameters<typeof TextInput>[0]>;

  return (
    <form id="comecar" onSubmit={submit} noValidate className="w-full max-w-[500px]">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Field
          key={ask}
          name={ask}
          label={ask === 'whatsapp' ? 'Seu WhatsApp com DDD' : 'Agora, o CEP de casa'}
          error={shown ? error : undefined}
          className="min-w-0 flex-1"
        >
          {ask === 'whatsapp' ? (
            <TextInput type="tel" inputMode="tel" autoComplete="tel" prefix="+55" mask={maskPhone} {...input} />
          ) : (
            <TextInput inputMode="numeric" autoComplete="postal-code" mask={maskCep} {...input} />
          )}
        </Field>
        {/* 2rem é a altura do rótulo com o espaço: o botão fica na linha do campo, com ou sem erro embaixo. */}
        <Button type="submit" className="sm:mt-8 sm:self-start">
          {ask === 'whatsapp' ? 'Começar cadastro' : 'Continuar'}
        </Button>
      </div>
      <span role="alert" className="sr-only">
        {announced}
      </span>
      {ask === 'whatsapp' ? (
        <>
          <p className="mt-3">Cadastro aberto. As vagas abrem depois, cidade por cidade.</p>
          <TextLink href="/entrar" className="mt-4 sm:hidden">
            Já tenho conta
          </TextLink>
        </>
      ) : (
        <>
          <p className="mt-3">É por ele que sabemos a sua cidade. Depois faltam nome, CPF, e-mail e senha.</p>
          <TextButton
            className="mt-4"
            // Sem isto o campo perderia o foco, a linha de erro empurraria o botão e o toque se perderia.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => (atCep() ? window.history.back() : go('whatsapp'))}
          >
            Voltar
          </TextButton>
        </>
      )}
    </form>
  );
}

/** O botão do fim da página volta ao formulário com o cursor no lugar certo. Se já estiver preenchido, envia. */
export function StartAgain() {
  const go = () => {
    const form = document.getElementById('comecar') as HTMLFormElement | null;
    const field = form?.querySelector('input');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (field?.value) form?.requestSubmit();
    form?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    form?.querySelector('input')?.focus({ preventScroll: true });
  };
  return (
    <Button className="w-full sm:w-auto" onClick={go}>
      Começar cadastro
    </Button>
  );
}
