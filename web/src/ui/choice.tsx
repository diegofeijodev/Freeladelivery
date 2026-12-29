'use client';

import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';
import { CheckIcon } from './icons';
import { useField } from './field';

interface Option<T extends string> {
  value: T;
  label: ReactNode;
}

const PILL =
  'relative inline-flex min-h-12 items-center justify-center gap-1.5 rounded-md border-[1.5px] px-4 py-2 text-center select-none has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)';
/** Item escolhido: fundo, borda e ícone. Três sinais, não só a cor. */
const picked = (on: boolean) =>
  on ? 'border-ink bg-brand font-semibold shadow-[inset_0_0_0_0.5px_var(--ink)]' : 'border-line-field bg-paper active:bg-fill';

interface ChoiceProps<T extends string> {
  name: string;
  options: readonly Option<T>[];
  value: T | null | undefined;
  onChange: (value: T) => void;
  onBlur?: () => void;
  /** Uma opção por linha, para respostas longas. */
  stacked?: boolean;
}

/** Escolha única em botões. Por baixo são rádios de verdade: setas do teclado e leitor de tela funcionam sozinhos. */
export function Choice<T extends string>({ name, options, value, onChange, onBlur, stacked }: ChoiceProps<T>) {
  const { invalid } = useField();
  return (
    <div className={clsx('flex gap-2', stacked ? 'flex-col' : 'flex-wrap')}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <label
            key={option.value}
            className={clsx(PILL, picked(on), stacked && 'justify-start text-left', invalid && !on && 'border-danger')}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={on}
              onChange={() => onChange(option.value)}
              onBlur={onBlur}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {on && <CheckIcon size={18} weight="bold" className="shrink-0" aria-hidden />}
            {option.label}
          </label>
        );
      })}
    </div>
  );
}

interface MultiChoiceProps<T extends string> {
  options: readonly (Option<T> & { full?: string })[];
  value: readonly T[];
  onChange: (value: T[]) => void;
  onBlur?: () => void;
}

export function MultiChoice<T extends string>({ options, value, onChange, onBlur }: MultiChoiceProps<T>) {
  const { invalid } = useField();
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option.value);
        return (
          <label key={option.value} className={clsx(PILL, picked(on), invalid && !on && 'border-danger')}>
            <input
              type="checkbox"
              checked={on}
              aria-label={option.full}
              onChange={() => onChange(options.map((o) => o.value).filter((v) => (v === option.value ? !on : value.includes(v))))}
              onBlur={onBlur}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {on && <CheckIcon size={18} weight="bold" className="shrink-0" aria-hidden />}
            {option.label}
          </label>
        );
      })}
    </div>
  );
}

/** Caixa de 24 px. Quem usa cuida da área de toque ao redor. */
export function CheckBox({ className, invalid, ...rest }: ComponentProps<'input'> & { invalid?: boolean }) {
  return (
    <span className={clsx('relative inline-grid size-6 shrink-0 place-items-center', className)}>
      <input
        type="checkbox"
        aria-invalid={invalid || undefined}
        className={clsx(
          'peer size-6 cursor-pointer appearance-none rounded-xs border-[1.5px] bg-paper checked:border-ink checked:bg-brand',
          invalid ? 'border-danger' : 'border-line-field',
        )}
        {...rest}
      />
      <CheckIcon size={16} weight="bold" className="pointer-events-none absolute opacity-0 peer-checked:opacity-100" aria-hidden />
    </span>
  );
}

/** Caixa com texto. A linha inteira é tocável. */
export function CheckLine({ children, ...rest }: ComponentProps<typeof CheckBox> & { children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
      <CheckBox {...rest} />
      <span>{children}</span>
    </label>
  );
}

/** Menos, número digitável, mais. */
export function Stepper({
  label,
  value,
  onChange,
  max = 99,
  id,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max?: number;
  id?: string;
}) {
  const set = (next: number) => onChange(Math.min(max, Math.max(0, next)));
  const button = 'grid size-11 place-items-center rounded-sm border-[1.5px] border-line-field text-xl active:bg-fill';
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <button type="button" className={button} onClick={() => set(value - 1)} aria-label={`Menos: ${label}`}>
        <span aria-hidden className="h-0.5 w-3.5 bg-ink" />
      </button>
      <input
        id={id}
        inputMode="numeric"
        aria-label={label}
        value={value}
        onChange={(event) => set(Number(event.target.value.replace(/\D/g, '').slice(0, 4)))}
        onFocus={(event) => event.target.select()}
        className="h-11 w-12 rounded-sm bg-transparent text-center font-semibold tabular-nums"
      />
      <button type="button" className={button} onClick={() => set(value + 1)} aria-label={`Mais: ${label}`}>
        <span
          aria-hidden
          className="relative h-0.5 w-3.5 bg-ink after:absolute after:-top-1.5 after:left-1.5 after:h-3.5 after:w-0.5 after:bg-ink"
        />
      </button>
    </div>
  );
}
