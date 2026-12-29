export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;

export interface LoginAttempts {
  failedLogins: number;
  lockedUntil: Date | null;
}

export const isLocked = ({ lockedUntil }: LoginAttempts, now: Date): boolean => lockedUntil !== null && lockedUntil > now;

/** Quinto erro seguido trava por 15 minutos. Trava vencida recomeça a conta, senão o primeiro erro travaria de novo. */
export function afterFailure(attempts: LoginAttempts, now: Date): LoginAttempts {
  const expired = attempts.lockedUntil !== null && attempts.lockedUntil <= now;
  const failedLogins = (expired ? 0 : attempts.failedLogins) + 1;
  const lockedUntil = failedLogins >= MAX_FAILURES ? new Date(now.getTime() + LOCK_MINUTES * 60_000) : null;
  return { failedLogins, lockedUntil };
}

/** Vale para login certo e para senha redefinida: nos dois casos a trava cai. */
export const CLEARED: LoginAttempts = { failedLogins: 0, lockedUntil: null };

/** Tira o link de senha nova. As três colunas andam juntas: o banco recusa um link pela metade. */
export const NO_RESET_LINK = { resetTokenHash: null, resetTokenExpiresAt: null, resetTokenCreatedAt: null };
