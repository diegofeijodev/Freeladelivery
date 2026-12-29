import clsx from 'clsx';
import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { ArrowLeftIcon, CircleNotchIcon } from './icons';

type Tone = 'primary' | 'secondary' | 'danger' | 'onInk';
type Size = 'normal' | 'compact';

const TONE: Record<Tone, string> = {
  primary: 'bg-ink text-brand active:bg-ink-top',
  secondary: 'border-[1.5px] border-line-field bg-paper text-ink active:bg-fill',
  danger: 'bg-danger text-paper active:opacity-90',
  /** Sobre a faixa preta. */
  onInk: 'border-2 border-brand text-brand active:bg-ink-top',
};

export const buttonClass = (tone: Tone = 'primary', size: Size = 'normal', className?: string) =>
  clsx(
    'inline-flex items-center justify-center gap-2 rounded-md px-5 text-center font-semibold transition-colors duration-(--time-press) ease-ui',
    size === 'normal' ? 'min-h-13 py-2' : 'min-h-11 py-1.5',
    TONE[tone],
    className,
  );

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  size?: Size;
  icon?: ReactNode;
  busy?: boolean;
  /** Texto enquanto trabalha: "Salvando", "Enviando". */
  busyLabel?: string;
}

/** Nunca fica apagado. Enquanto trabalha, muda o texto e ignora o segundo toque, sem mudar de largura. */
export function Button({ tone, size, icon, busy = false, busyLabel, className, children, onClick, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      aria-disabled={busy || undefined}
      onClick={(event) => (busy ? event.preventDefault() : onClick?.(event))}
      className={buttonClass(tone, size, className)}
      {...rest}
    >
      <span className="grid">
        <span className={clsx('col-start-1 row-start-1 inline-flex items-center justify-center gap-2', busy && 'invisible')}>
          {icon}
          {children}
        </span>
        {busy && (
          <span className="col-start-1 row-start-1 inline-flex items-center justify-center gap-2 whitespace-nowrap">
            <CircleNotchIcon size={20} weight="bold" className="animate-spin" aria-hidden />
            {busyLabel ?? children}
          </span>
        )}
      </span>
    </button>
  );
}

export function ButtonLink({
  tone,
  size,
  icon,
  className,
  children,
  ...rest
}: ComponentProps<typeof Link> & { tone?: Tone; size?: Size; icon?: ReactNode }) {
  return (
    <Link className={buttonClass(tone, size, className as string)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

const TEXT = 'tap inline-flex items-center gap-1.5 font-semibold underline underline-offset-4 decoration-1 hover:decoration-2';

export function TextButton({ className, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={clsx(TEXT, className)} {...rest} />;
}

export function TextLink({ className, ...rest }: ComponentProps<typeof Link>) {
  return <Link className={clsx(TEXT, className)} {...rest} />;
}

/** "Voltar" do topo da página. Com `onClick`, quem usa decide se sai. */
export function BackLink({ children, className, ...rest }: ComponentProps<typeof Link>) {
  return (
    <TextLink className={clsx('no-underline hover:underline', className)} {...rest}>
      <ArrowLeftIcon size={20} weight="bold" aria-hidden />
      {children}
    </TextLink>
  );
}
