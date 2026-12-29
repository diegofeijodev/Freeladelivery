import type { Metadata } from 'next';
import { digits } from './masks';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3027').replace(/\/$/, '');
const SUPPORT = digits(process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? '');
export const SUPPORT_EMAIL = 'freeladelivery@gmail.com';
/** O que aparece quando o link é compartilhado. Página que define o próprio `openGraph` precisa repetir isto. */
export const PREVIEW = {
  locale: 'pt_BR',
  type: 'website' as const,
  siteName: 'Freela Delivery',
  images: [{ url: '/previa.png', width: 1200, height: 630, alt: 'Freela Delivery' }],
} satisfies Metadata['openGraph'];
export const INSTAGRAM = 'https://www.instagram.com/freeladelivery';

/** Versões dos textos legais que a pessoa aceita. Precisam ser as mesmas de `api/src/domain/legal.ts`. */
export const LEGAL_VERSION = '2026-12-29.2';

/** `number` já vem com o 55 na frente, como está no banco. */
export const whatsappLink = (number: string, text: string): string => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

/** Conversa com a equipe. Sem o número configurado, abre um e-mail com o mesmo texto. */
export const support = (text: string): { href: string; byWhatsapp: boolean } =>
  SUPPORT
    ? { href: whatsappLink(SUPPORT, text), byWhatsapp: true }
    : { href: `mailto:${SUPPORT_EMAIL}?body=${encodeURIComponent(text)}`, byWhatsapp: false };
