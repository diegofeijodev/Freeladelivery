'use client';

import * as Radix from '@radix-ui/react-dialog';
import { useRef, type ReactNode } from 'react';
import { Button } from './button';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  confirm: string;
  busyLabel?: string;
  busy?: boolean;
  tone?: 'primary' | 'danger';
  cancel?: string;
  onConfirm: () => void;
}

/** Janela de confirmação: o título pergunta e o botão repete o verbo. O foco vai para o título ao abrir. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  children,
  confirm,
  busyLabel,
  busy,
  tone = 'primary',
  cancel = 'Voltar',
  onConfirm,
}: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-ink/60" />
        <Radix.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            heading.current?.focus();
          }}
          className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-h-[calc(100dvh-2rem)] max-w-[480px] flex-col gap-4 overflow-y-auto rounded-card bg-paper p-6 shadow-dialog outline-none sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2"
        >
          <Radix.Title ref={heading} tabIndex={-1} className="type-heading">
            {title}
          </Radix.Title>
          {description && (
            <Radix.Description asChild>
              <div className="whitespace-pre-line text-ink-2">{description}</div>
            </Radix.Description>
          )}
          {children}
          <div className="mt-2 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
            <Button tone={tone} busy={busy} busyLabel={busyLabel} onClick={onConfirm}>
              {confirm}
            </Button>
            {!busy && (
              <Button tone="secondary" onClick={onClose}>
                {cancel}
              </Button>
            )}
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
