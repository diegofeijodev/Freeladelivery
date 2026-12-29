type Values = Record<string, unknown>;

/**
 * O que foi digitado e ainda não foi salvo, por formulário. Serve para o botão voltar do celular e para a sessão que vence no meio.
 * Só na memória desta aba: CPF e chave Pix não ficam gravados no aparelho.
 */
const drafts = new Map<string, Values>();

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Guarda só os campos que mudaram. O resto volta como estiver salvo, porque outra etapa pode ter mudado o valor sugerido. */
export function keepDraft(key: string, saved: Values, typed: Values): void {
  const changed = Object.fromEntries(Object.entries(typed).filter(([name, value]) => !same(value, saved[name])));
  if (Object.keys(changed).length > 0) drafts.set(key, structuredClone(changed));
  else drafts.delete(key);
}

export const draftOf = (key: string): Values | undefined => drafts.get(key);
export const dropDraft = (key: string): boolean => drafts.delete(key);
export const dropAllDrafts = (): void => drafts.clear();
