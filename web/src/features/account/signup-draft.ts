/**
 * O WhatsApp digitado na página inicial, até criar a conta. Fica só na memória da página: não vai para o endereço, para o
 * histórico nem para o armazenamento do navegador.
 */
let draft: string | null = null;
let source: string | null = null;

export const signupWhatsapp = () => draft;
export const saveSignupWhatsapp = (next: string | null) => {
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
