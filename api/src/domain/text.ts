/** Para comparar nomes sem diferença de acento e de maiúscula. "São José d'Oeste" vira "sao jose d oeste". */
export const searchable = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Tira espaço das pontas e espaço repetido no meio. */
export const tidy = (value: string): string => value.trim().replace(/\s+/g, ' ');
