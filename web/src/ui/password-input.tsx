'use client';

import { useState, type ComponentProps } from 'react';
import { TextInput } from './field';
import { EyeIcon, EyeSlashIcon } from './icons';

export function PasswordInput(props: ComponentProps<typeof TextInput>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeSlashIcon : EyeIcon;
  return (
    <TextInput
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      suffix={
        <button
          type="button"
          aria-pressed={visible}
          aria-label="Mostrar senha"
          onClick={() => setVisible((v) => !v)}
          className="mr-1 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-sm px-3 text-small font-semibold active:bg-fill"
        >
          <Icon key={String(visible)} size={20} weight="bold" className="animate-settle" aria-hidden />
          {visible ? 'Esconder' : 'Mostrar'}
        </button>
      }
    />
  );
}
