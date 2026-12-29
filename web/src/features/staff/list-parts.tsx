'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { CityInput } from '@/features/places/city-input';
import type { City } from '@/features/places/city';
import { apiBlob } from '@/lib/api';
import { Button, TextButton } from '@/ui/button';
import { ConfirmDialog } from '@/ui/dialog';
import { ErrorNotice } from '@/ui/feedback';
import { Field, Select, TextInput } from '@/ui/field';
import { CheckCircleIcon, CopyIcon, DownloadSimpleIcon, XIcon } from '@/ui/icons';

const hidden = (text: string) => <span className="sr-only">{text}</span>;

export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field name="busca" label={hidden(label)} className="min-w-0 gap-0 sm:min-w-72 sm:flex-1 lg:max-w-96">
      <TextInput
        type="search"
        compact
        autoComplete="off"
        enterKeyHint="search"
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function FilterSelect({
  name,
  label,
  value,
  options,
  onChange,
}: {
  name: string;
  label: string;
  value: string | null;
  options: Record<string, string>;
  onChange: (value: string | null) => void;
}) {
  return (
    <Field name={`filtro-${name}`} label={hidden(label)} className="gap-0">
      <Select value={value ?? ''} onChange={(event) => onChange(event.target.value || null)}>
        <option value="">{label}</option>
        {Object.entries(options).map(([code, text]) => (
          <option key={code} value={code}>
            {text}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function CityFilter({ value, onChange }: { value: City | null; onChange: (city: City | null) => void }) {
  return (
    <Field name="filtro-cidade" label={hidden('Cidade')} className="gap-0 sm:w-56">
      <CityInput compact placeholder="Cidade" value={value} onChange={onChange} />
    </Field>
  );
}

/** Cada filtro ligado, com um X para tirar só ele. */
export function ActiveFilters({ items, onClear }: { items: { label: string; remove: () => void }[]; onClear: () => void }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {items.map(({ label, remove }) => (
        <button
          key={label}
          type="button"
          onClick={remove}
          className="tap inline-flex min-h-9 items-center gap-1.5 rounded-full bg-fill-2 pr-2 pl-3.5 text-small font-semibold"
        >
          {label}
          <span className="sr-only">, tirar filtro</span>
          <XIcon size={14} weight="bold" aria-hidden />
        </button>
      ))}
      <TextButton className="ml-2 text-small" onClick={onClear}>
        Limpar filtros
      </TextButton>
    </div>
  );
}

export function Pages({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (page: number) => void }) {
  const last = Math.max(1, Math.ceil(total / size));
  if (last === 1) return null;
  return (
    <nav aria-label="Páginas" className="flex items-center gap-6">
      {page > 1 && <TextButton onClick={() => onPage(page - 1)}>Anterior</TextButton>}
      <span className="tabular-nums">
        {page} de {last}
      </span>
      {page < last && <TextButton onClick={() => onPage(page + 1)}>Próxima</TextButton>}
    </nav>
  );
}

/** Baixa só o que está filtrado, depois de avisar que a planilha tem dado pessoal. */
export function ExportButton({ path, total, noun }: { path: string; total: number | undefined; noun: 'cadastro' | 'restaurante' }) {
  const [asking, setAsking] = useState(false);
  const [nothing, setNothing] = useState(false);
  const count = total ?? 0;
  const label = `${count} ${count === 1 ? noun : `${noun}s`}`;
  const download = useMutation({
    mutationFn: async () => {
      const { blob, name } = await apiBlob(path);
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement('a'), { href: url, download: name ?? `${noun}s.csv` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return label;
    },
    onSuccess: () => setAsking(false),
  });
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        tone="secondary"
        size="compact"
        icon={<DownloadSimpleIcon size={20} weight="bold" aria-hidden />}
        onClick={() => {
          download.reset();
          setNothing(count === 0);
          setAsking(count > 0);
        }}
      >
        Baixar planilha
      </Button>
      <p role="status" className="text-small font-semibold empty:hidden">
        {nothing && count === 0 && (total === undefined ? 'A lista ainda não abriu.' : `Não há ${noun} para baixar.`)}
        {download.isSuccess && (
          <span className="flex items-center gap-1.5 text-success">
            <CheckCircleIcon size={18} weight="fill" aria-hidden />
            Planilha baixada com {download.data}
          </span>
        )}
      </p>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={`Baixar ${label}?`}
        description="A planilha tem nome, WhatsApp e e-mail. Guarde em lugar seguro e apague quando terminar."
        confirm="Baixar planilha"
        busy={download.isPending}
        busyLabel="Baixando"
        onConfirm={() => download.mutate()}
      >
        {download.isError && <ErrorNotice error={download.error} />}
      </ConfirmDialog>
    </div>
  );
}

export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  return (
    <div className={className}>
      <Button
        tone="secondary"
        size="compact"
        icon={<CopyIcon size={20} weight="bold" aria-hidden />}
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {copied ? 'Link copiado' : label}
      </Button>
      {copied === false && <p className="mt-2 text-small break-all select-all">{text}</p>}
    </div>
  );
}

export function EmptyList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <p>{title}</p>
      {children}
    </div>
  );
}
