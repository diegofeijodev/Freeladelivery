const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

interface Incoming {
  method: string;
  origin: string | undefined;
  /** Se a sessão veio pelo cookie, que o navegador manda sozinho. Token no cabeçalho não corre esse risco. */
  viaCookie: boolean;
}

/**
 * Barra escrita vinda de outro site (CSRF). Vale também sem cookie: sem isso, uma página de fora faria a pessoa entrar na conta
 * de quem ataca e preencher ali o próprio CPF. `Origin` ausente só passa sem cookie, que é o caso de um aplicativo.
 */
export function isForgedWrite({ method, origin, viaCookie }: Incoming, allowed: string[]): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return false;
  return origin === undefined ? viaCookie : !allowed.includes(origin);
}
