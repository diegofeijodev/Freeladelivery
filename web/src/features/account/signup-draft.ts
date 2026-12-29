import type { City } from '@/features/places/city';

/**
 * O que a pessoa digitou na página inicial, até criar a conta. Fica só na memória da página: não vai para o endereço, para
 * o histórico nem para o armazenamento do navegador.
 */
interface SignupDraft {
  whatsapp: string;
  city: City;
}
let draft: SignupDraft | null = null;
let source: string | null = null;

export const signupDraft = () => draft;
export const saveSignupDraft = (next: SignupDraft | null) => {
  draft = next;
};

/** De onde a pessoa veio: `utm_source` e `utm_campaign` juntos com barra, como "instagram/motoboy-jundiai". */
export function sourceFrom(search: string): string | null {
  const params = new URLSearchParams(search);
  return [params.get('utm_source'), params.get('utm_campaign')].filter(Boolean).join('/').slice(0, 120) || null;
}
export const rememberSource = (search: string) => {
  source ??= sourceFrom(search);
};
export const signupSource = () => source;
