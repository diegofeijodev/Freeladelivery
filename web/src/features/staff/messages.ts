import { cityLabel } from '@/features/places/city';
import { DOCUMENT_LABEL, STEP_LABEL, rejectionText } from '@/features/registration/codes';
import { clock, fullDay, shortDay } from '@/lib/dates';
import { SITE_URL } from '@/lib/site';
import type { Interest, RegistrationFile } from './wire';

/** Mensagens prontas de docs/design/textos.md. O WhatsApp abre com o texto, e quem envia é a pessoa da equipe. */
const PANEL = `${SITE_URL}/painel`;
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;
const hello = (name: string) => `Oi, ${firstName(name)}. Aqui é a equipe do Freela Delivery.`;
const text = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join('\n\n');
const lowerFirst = (value: string) => value.charAt(0).toLowerCase() + value.slice(1);

/** O texto certo para a situação do cadastro. Em análise não há nada para avisar. */
export function statusMessage(file: RegistrationFile): string {
  const { account, status, decision_message, documents, next_step } = file;
  const hi = hello(account.name);
  switch (status) {
    case 'draft':
      return text(
        hi,
        next_step === 'functions'
          ? 'Você criou sua conta e falta completar o cadastro. Só vê vaga quem tem o cadastro aprovado.'
          : `Você começou seu cadastro e parou em "${STEP_LABEL[next_step ?? 'review']}". O que você preencheu está salvo.`,
        `Para continuar:\n${PANEL}`,
        'Se travou em alguma parte, responda aqui.',
      );
    case 'approved': {
      const city = cityLabel(account.city);
      return text(
        hi,
        'Seu cadastro foi aprovado. Conferimos seus documentos e está tudo certo.',
        account.whatsapp_opt_in
          ? `Ainda não abrimos vagas em ${city}. Quando abrir, chamamos você por aqui.`
          : `Ainda não abrimos vagas em ${city}. Se quiser um aviso quando abrir, ative no seu painel:\n${PANEL}`,
        account.whatsapp_opt_in && `Se mudar seu telefone ou seus horários, atualize no painel:\n${PANEL}`,
      );
    }
    case 'changes_requested': {
      const lines = documents
        .filter((d) => d.status === 'rejected')
        .map((d) => `- ${DOCUMENT_LABEL[d.kind]}: ${lowerFirst(rejectionText(d.kind, d.reject_reason, d.note))}`);
      return text(
        hi,
        `Conferimos seu cadastro e falta acertar:${lines.length > 0 ? `\n${lines.join('\n')}` : ''}`,
        decision_message,
        `Entre no painel para corrigir. Depois, toque em "Enviar de novo":\n${PANEL}`,
        'O resto do seu cadastro continua salvo.',
      );
    }
    case 'rejected':
      return text(
        hi,
        `Conferimos seu cadastro e ele não foi aprovado.${decision_message ? `\nMotivo: ${decision_message}` : ''}`,
        'Se você acha que houve engano, responda esta mensagem.',
      );
    case 'submitted':
      return hi;
  }
}

export const passwordMessage = (name: string, url: string, expiresAt: string): string =>
  text(
    hello(name),
    `Você pediu uma senha nova. Abra este link e crie a sua:\n${url}`,
    `O link vale até ${shortDay(expiresAt)} às ${clock(expiresAt)} e só funciona uma vez.`,
    'Não mande este link para ninguém. A equipe nunca pede a sua senha.\nSe não foi você que pediu, não abra o link e avise por aqui.',
  );

export const restaurantMessage = ({ contact_name, restaurant_name, city, created_at }: Interest): string =>
  text(
    hello(contact_name),
    `Você deixou o ${restaurant_name} na nossa lista em ${fullDay(created_at)}. Podemos conversar sobre motoboy em ${cityLabel(city)}?`,
  );
