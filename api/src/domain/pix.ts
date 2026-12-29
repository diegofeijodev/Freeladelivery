import { isValidCpf, onlyDigits } from './cpf';
import { normalizeMobile } from './phone';

export const PIX_KEY_TYPES = ['cpf', 'phone', 'email', 'random'] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Deixa a chave no formato que o Banco Central espera (telefone com +55, CPF só com números). Inválida = null. */
export function normalizePixKey(type: PixKeyType, value: string): string | null {
  const text = value.trim();
  switch (type) {
    case 'cpf':
      return isValidCpf(text) ? onlyDigits(text) : null;
    case 'phone': {
      const mobile = normalizeMobile(text);
      return mobile && `+${mobile}`;
    }
    case 'email': {
      const email = text.toLowerCase();
      return email.length <= 77 && EMAIL.test(email) ? email : null; // o tamanho vem antes, como em common/http/fields.ts
    }
    case 'random': {
      const key = text.toLowerCase();
      return UUID.test(key) ? key : null;
    }
  }
}
