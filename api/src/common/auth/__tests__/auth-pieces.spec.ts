import { afterFailure, CLEARED, isLocked, MAX_FAILURES } from '../login-lock';
import { fitsBcrypt, hashPassword, verifyPassword } from '../password';
import { hashToken, looksLikeToken, newToken } from '../token';

describe('senha', () => {
  it('confere a certa e recusa a errada', async () => {
    const hash = await hashPassword('moto-vermelha');
    expect(await verifyPassword('moto-vermelha', hash)).toBe(true);
    expect(await verifyPassword('moto-azul', hash)).toBe(false);
  });
  it('sem conta é sempre falso, mesmo com a senha do hash de disfarce', async () => {
    expect(await verifyPassword('senha-que-ninguem-usa', null)).toBe(false);
  });
  it('conta bytes, não letras', () => {
    expect(fitsBcrypt('a'.repeat(72))).toBe(true);
    expect(fitsBcrypt('a'.repeat(73))).toBe(false);
    expect(fitsBcrypt('ã'.repeat(37))).toBe(false);
  });
});

describe('token', () => {
  it('é único, tem formato reconhecível e não volta do hash', () => {
    const token = newToken();
    expect(token).not.toBe(newToken());
    expect(looksLikeToken(token)).toBe(true);
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(looksLikeToken(hashToken(token))).toBe(false);
    expect(looksLikeToken(undefined)).toBe(false);
  });
});

describe('trava de tentativas', () => {
  const now = new Date('2026-12-28T12:00:00Z');
  const failTimes = (times: number) => Array.from({ length: times }).reduce<typeof CLEARED>((a) => afterFailure(a, now), CLEARED);

  it('só trava no quinto erro', () => {
    expect(isLocked(failTimes(MAX_FAILURES - 1), now)).toBe(false);
    expect(isLocked(failTimes(MAX_FAILURES), now)).toBe(true);
  });
  it('solta depois de 15 minutos e recomeça a conta', () => {
    const locked = failTimes(MAX_FAILURES);
    const later = new Date('2026-12-28T12:15:00Z');
    expect(isLocked(locked, later)).toBe(false);
    expect(afterFailure(locked, later)).toEqual({ failedLogins: 1, lockedUntil: null });
  });
});
