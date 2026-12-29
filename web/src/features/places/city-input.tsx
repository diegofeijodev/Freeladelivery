'use client';

import clsx from 'clsx';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { TextButton } from '@/ui/button';
import { TextInput, useField } from '@/ui/field';
import { cityLabel, onlyMatch, searchCities, type City } from './city';

interface Props {
  value: City | null;
  onChange: (city: City | null) => void;
  onBlur?: () => void;
  compact?: boolean;
  /** Texto mostrado sem nada escolhido. Só nos filtros da equipe. */
  placeholder?: string;
}

/** Campo com lista, no padrão "combobox" do W3C: setas escolhem, Enter confirma, Esc fecha. */
export function CityInput({ value, onChange, onBlur, compact, placeholder }: Props) {
  const { id } = useField();
  const [text, setText] = useState(value ? cityLabel(value) : '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [query, setQuery] = useState('');
  const box = useRef<HTMLDivElement>(null);

  // Valor trocado por fora ("Limpar filtros", rascunho que voltou).
  const [seen, setSeen] = useState(value);
  if (seen?.id !== value?.id) {
    setSeen(value);
    if (value) setText(cityLabel(value));
    else if (seen && text === cityLabel(seen)) setText('');
  }

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 180);
    return () => clearTimeout(timer);
  }, [text]);

  const search = value ? '' : query;
  const cities = useQuery({
    queryKey: ['cities', search.toLowerCase()],
    queryFn: ({ signal }) => searchCities(search, signal),
    enabled: search.length >= 2,
    staleTime: Infinity,
    networkMode: 'always',
    placeholderData: (previous) => previous,
  });
  const list = search.length >= 2 ? (cities.data ?? []) : [];
  const expanded = open && !value && text.trim().length >= 2;

  const choose = (city: City) => {
    setText(cityLabel(city));
    setSeen(city);
    onChange(city);
    setOpen(false);
    setActive(-1);
  };

  const leave = async () => {
    setOpen(false);
    if (!value && text.trim().length >= 2) {
      const found = onlyMatch(text, query === text.trim() && cities.data ? cities.data : await searchCities(text.trim()).catch(() => []));
      if (found) choose(found);
    }
    onBlur?.();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return setOpen(false);
    if (event.key === 'Enter' && expanded && list.length > 0) {
      event.preventDefault();
      const city = list[Math.max(active, 0)];
      if (city) choose(city);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    setOpen(true);
    if (list.length > 0) setActive((i) => (i + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length);
  };

  return (
    <div
      ref={box}
      className="relative"
      onBlur={(event) => {
        if (!box.current?.contains(event.relatedTarget)) void leave();
      }}
    >
      <TextInput
        role="combobox"
        aria-expanded={expanded}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? `${id}-opcao-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        compact={compact}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(-1);
          if (value) {
            setSeen(null);
            onChange(null);
          }
        }}
        onKeyDown={onKeyDown}
      />
      {expanded && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-line bg-paper text-ink shadow-float">
          <ul id={`${id}-lista`} role="listbox" aria-label="Cidades">
            {list.map((city, i) => (
              <li
                key={city.id}
                id={`${id}-opcao-${i}`}
                role="option"
                aria-selected={i === active}
                // Antes do foco sair do campo, senão a lista fecha e o toque se perde.
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(city)}
                className={clsx('flex min-h-12 cursor-pointer items-center px-4 py-2', i === active ? 'bg-fill-2' : 'hover:bg-fill')}
              >
                {cityLabel(city)}
              </li>
            ))}
          </ul>
          {list.length === 0 && (
            <div className="px-4 py-3 text-small text-ink-2" role="status">
              {cities.isError ? (
                <>
                  <p>A lista de cidades não abriu. Confira a internet e tente de novo.</p>
                  <TextButton className="mt-2 text-ink" onClick={() => void cities.refetch()}>
                    Tentar de novo
                  </TextButton>
                </>
              ) : cities.isFetching || query !== text.trim() ? (
                'Procurando'
              ) : (
                'Nenhuma cidade com esse nome. Confira como escreveu.'
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
