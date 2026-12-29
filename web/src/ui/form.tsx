'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useForm, type DefaultValues, type FieldErrors, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';
import { ApiError } from '@/lib/api';
import { draftOf, keepDraft } from './drafts';
import { fieldId } from './field';
import { WarningCircleIcon } from './icons';

/** `{ motorcycle: { plate: { message } } }` vira `{ 'motorcycle.plate': 'Digite a placa...' }`. */
function flatten(errors: object, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).flatMap(([key, value]) => {
      if (!value || typeof value !== 'object') return [];
      const path = prefix + key;
      const { message, type } = value as { message?: unknown; type?: unknown };
      if (typeof type === 'string' && typeof message === 'string') return [[path, message]];
      return Object.entries(flatten(value, `${path}.`));
    }),
  );
}

const byScreenOrder = (a: string, b: string): number => {
  const [first, second] = [document.getElementById(fieldId(a)), document.getElementById(fieldId(b))];
  if (!first || !second) return first ? -1 : 1;
  return first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
};

interface Options<S extends z.ZodType<unknown, z.ZodTypeDef, FieldValues>> {
  schema: S;
  defaultValues: DefaultValues<z.input<S>>;
  /** Envia. Erro da API com `fields` volta sozinho para o campo certo. */
  submit: (values: z.output<S>) => Promise<unknown>;
  /** Nome do campo na API para o nome na tela, quando são diferentes. */
  rename?: Record<string, string>;
  /** Nome do rascunho. Com ele, o que foi digitado e não salvo volta se a pessoa sair e abrir a tela de novo. */
  draft?: string;
}

/**
 * Formulário padrão do projeto: confere com zod, mostra o erro ao sair do campo, junta tudo no resumo do topo e trata a
 * resposta da API. O texto digitado nunca se perde quando o envio falha.
 */
export function useApiForm<S extends z.ZodType<unknown, z.ZodTypeDef, FieldValues>>({
  schema,
  defaultValues,
  submit,
  rename = {},
  draft,
}: Options<S>) {
  type Input = z.input<S>;
  // O zod 3 e o resolver descrevem a saída de formas diferentes; o par entrada/saída já está garantido por `S`.
  const form = useForm<Input, unknown, z.output<S>>({
    resolver: zodResolver(schema as never) as never,
    defaultValues,
    mode: 'onTouched',
    shouldFocusError: false,
  });
  const { getValues, reset, subscribe } = form;
  const saved = useRef(defaultValues as FieldValues);
  useEffect(() => {
    if (!draft) return;
    const typed = draftOf(draft);
    if (typed) reset({ ...saved.current, ...typed } as Input, { keepDefaultValues: true });
    return subscribe({ formState: { values: true }, callback: () => keepDraft(draft, saved.current, getValues()) });
  }, [draft, getValues, reset, subscribe]);

  const mutation = useMutation({ mutationFn: submit });
  const [listed, setListed] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const errors = flatten(form.formState.errors as FieldErrors);

  const show = useCallback((names: string[]) => {
    setListed([...names].sort(byScreenOrder));
    setAttempt((n) => n + 1);
  }, []);

  const send = async (values: z.output<S>) => {
    setListed([]);
    try {
      await mutation.mutateAsync(values);
    } catch (error) {
      if (!(error instanceof ApiError)) return;
      const fields = Object.entries(error.fields).filter(([name]) => name !== '_');
      const names = fields.map(([name, message]) => {
        const path = rename[name] ?? name;
        form.setError(path as Path<Input>, { type: 'api', message });
        return path;
      });
      if (names.length > 0) show(names);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (mutation.isPending) return;
    mutation.reset();
    void form.handleSubmit(send, (invalid) => show(Object.keys(flatten(invalid))))();
  };

  const failure = mutation.error;
  const hasFields = failure instanceof ApiError && Object.keys(failure.fields).some((name) => name !== '_');
  return {
    ...form,
    onSubmit,
    busy: mutation.isPending,
    /** Falha que não é de um campo: sem internet, erro nosso, conflito. */
    failure: hasFields ? null : failure,
    errorOf: (name: Path<Input>) => errors[name],
    summary: { attempt, items: listed.flatMap((name) => (errors[name] ? [{ name, message: errors[name] }] : [])) },
  };
}

interface Summary {
  attempt: number;
  items: { name: string; message: string }[];
}

/** Resumo no topo do formulário. Recebe o foco a cada tentativa, e cada linha leva ao campo. */
export function ErrorSummary({ summary: { attempt, items } }: { summary: Summary }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (attempt > 0) box.current?.focus();
  }, [attempt]);
  if (items.length === 0) return null;
  return (
    <div ref={box} tabIndex={-1} role="alert" className="scroll-mt-4 rounded-md border-2 border-danger bg-paper p-4">
      <p className="flex items-center gap-2 font-semibold">
        <WarningCircleIcon size={20} weight="fill" className="shrink-0 text-danger" aria-hidden />
        {items.length === 1 ? 'Falta acertar 1 campo' : `Falta acertar ${items.length} campos`}
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map(({ name, message }) => (
          <li key={name}>
            <a
              href={`#${fieldId(name)}`}
              onClick={(event) => {
                event.preventDefault();
                const target = document.getElementById(fieldId(name));
                target?.focus({ preventScroll: true });
                target?.scrollIntoView({ block: 'center' });
              }}
              className="tap text-small underline underline-offset-4"
            >
              {message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
