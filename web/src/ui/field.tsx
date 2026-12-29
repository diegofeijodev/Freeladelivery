'use client';

import clsx from 'clsx';
import { createContext, useContext, type ComponentProps, type ReactNode, type Ref } from 'react';
import { InfoIcon, WarningCircleIcon } from './icons';

/** `id` do controle a partir do caminho do campo. O resumo de erros usa o mesmo para levar até ele. */
export const fieldId = (name: string) => `campo-${name.replace(/\./g, '-')}`;

interface FieldMeta {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
}
const FieldContext = createContext<FieldMeta | null>(null);

/** Atributos de acessibilidade para o controle dentro de um `Field`. */
export function useField(): FieldMeta {
  const meta = useContext(FieldContext);
  if (!meta) throw new Error('Controle fora de um Field.');
  return meta;
}

interface FieldProps {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  note?: ReactNode;
  /** Pergunta com várias opções: vira `fieldset`, porque não há um controle só para o rótulo apontar. */
  group?: boolean;
  className?: string;
  children: ReactNode;
}

export function Field({ name, label, hint, error, note, group = false, className, children }: FieldProps) {
  const id = fieldId(name);
  const describedBy = [hint && `${id}-dica`, error && `${id}-erro`].filter(Boolean).join(' ') || undefined;
  const body = (
    <>
      {hint && (
        <p id={`${id}-dica`} className="text-small text-ink-2">
          {hint}
        </p>
      )}
      <FieldContext value={{ id, describedBy, invalid: Boolean(error) }}>{children}</FieldContext>
      {error && <FieldError id={`${id}-erro`}>{error}</FieldError>}
      {note && <Note>{note}</Note>}
    </>
  );
  if (group) {
    return (
      <fieldset id={id} tabIndex={-1} aria-describedby={describedBy} className={clsx('flex min-w-0 flex-col gap-2', className)}>
        <legend className="mb-2 font-semibold">{label}</legend>
        {body}
      </fieldset>
    );
  }
  return (
    <div className={clsx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {body}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-small font-semibold text-error-text">
      <WarningCircleIcon size={18} weight="fill" className="mt-px shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Aviso conforme a resposta. Não é erro e não trava nada. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-small text-ink-2" role="status">
      <InfoIcon size={18} className="mt-px shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export const Optional = () => <span className="font-normal text-ink-2"> (opcional)</span>;

/** Borda de 1,5 px que vira 2 px no foco e no erro, sem o campo pular: a sombra interna completa a diferença. */
export const controlClass = (invalid: boolean, className?: string) =>
  clsx(
    'w-full rounded-md border-[1.5px] bg-paper text-ink outline-none transition-shadow duration-(--time-press)',
    'focus-within:border-ink focus-within:shadow-[inset_0_0_0_0.5px_var(--ink)]',
    invalid ? 'border-danger shadow-[inset_0_0_0_0.5px_var(--danger)]' : 'border-line-field',
    className,
  );

interface TextInputProps extends Omit<ComponentProps<'input'>, 'prefix'> {
  mask?: (value: string) => string;
  prefix?: ReactNode;
  suffix?: ReactNode;
  compact?: boolean;
  ref?: Ref<HTMLInputElement>;
}

const significant = (value: string) => value.replace(/[^0-9A-Za-z]/g, '').length;

/** Aplica a máscara sem jogar o cursor para o fim quando a pessoa corrige um número no meio. */
function applyMask(input: HTMLInputElement, mask: (value: string) => string) {
  const caret = input.selectionStart;
  const atEnd = caret === null || caret === input.value.length;
  const before = atEnd ? 0 : significant(input.value.slice(0, caret));
  input.value = mask(input.value);
  if (atEnd) return;
  let position = 0;
  for (let seen = 0; position < input.value.length && seen < before; position += 1) seen += significant(input.value[position] ?? '');
  input.setSelectionRange(position, position);
}

export function TextInput({ mask, prefix, suffix, compact, className, onChange, ref, ...rest }: TextInputProps) {
  const { id, describedBy, invalid } = useField();
  return (
    <div className={controlClass(invalid, clsx('flex items-center', className))}>
      {prefix && <span className="shrink-0 border-r border-line py-1 pr-3 pl-4 text-ink-2">{prefix}</span>}
      <input
        id={id}
        ref={ref}
        type="text"
        enterKeyHint="next"
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          if (mask) applyMask(event.currentTarget, mask);
          onChange?.(event);
        }}
        className={clsx('w-full min-w-0 bg-transparent px-4 outline-none', compact ? 'h-[41px]' : 'h-[49px]')}
        {...rest}
      />
      {suffix}
    </div>
  );
}

export function TextArea({ className, ...rest }: ComponentProps<'textarea'>) {
  const { id, describedBy, invalid } = useField();
  return (
    <textarea
      id={id}
      rows={4}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      className={controlClass(invalid, clsx('px-4 py-3', className))}
      {...rest}
    />
  );
}

export function Select({ className, children, ...rest }: ComponentProps<'select'>) {
  const { id, describedBy, invalid } = useField();
  return (
    <select
      id={id}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      className={controlClass(invalid, clsx('h-11 px-3', className))}
      {...rest}
    >
      {children}
    </select>
  );
}
