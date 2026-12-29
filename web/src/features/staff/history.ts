import {
  DOCUMENT_LABEL,
  REJECT_REASON_LABEL,
  STEP_LABEL,
  type DocumentKind,
  type RejectReason,
  type StepCode,
} from '@/features/registration/codes';
import { firstName } from './messages';
import type { RegistrationFile } from './wire';

const CONFIRMED: Record<string, string> = {
  'requirement.cnh_valid': 'prazo da CNH',
  'requirement.ear': 'EAR',
  'requirement.course': 'curso',
};
const list = new Intl.ListFormat('pt-BR');
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Uma linha do histórico em frase. Ação que a tela ainda não conhece aparece com o código, em vez de sumir. */
export function eventText({ action, actor_name, data }: RegistrationFile['events'][number], personName: string): string {
  const person = firstName(personName);
  const staff = actor_name ?? 'Equipe';
  const document = DOCUMENT_LABEL[text(data.kind) as DocumentKind] ?? 'documento';
  const message = text(data.message);
  switch (action) {
    case 'registration_submitted':
      return `${person} enviou o cadastro`;
    case 'registration_returned': {
      const changed = strings(data.changed).map((code) => STEP_LABEL[code as StepCode] ?? DOCUMENT_LABEL[code as DocumentKind] ?? code);
      return `${person} mudou ${changed.length > 0 ? `"${list.format(changed)}"` : 'o cadastro'} depois de aprovado, e o cadastro voltou para análise`;
    }
    case 'registration_approved': {
      const confirmed = strings(data.confirmed_requirements).map((code) => CONFIRMED[code] ?? code);
      return [
        `${staff} aprovou o cadastro`,
        confirmed.length > 0 && `Confirmou ${list.format(confirmed)}`,
        data.note && `Observação: ${text(data.note)}`,
      ]
        .filter(Boolean)
        .join('. ');
    }
    case 'registration_changes_requested':
      return `${staff} pediu correção${message ? `: ${message}` : ''}`;
    case 'registration_rejected':
      return `${staff} recusou o cadastro${message ? `: ${message}` : ''}`;
    case 'document_viewed':
      return `${staff} abriu: ${document}`;
    case 'document_reviewed':
      return data.status === 'accepted'
        ? `${staff} marcou como certo: ${document}`
        : `${staff} pediu outro: ${document}${data.reason ? `, ${REJECT_REASON_LABEL[text(data.reason) as RejectReason]?.toLowerCase()}` : ''}`;
    case 'password_link_created':
      return `${staff} gerou um link de nova senha`;
    default:
      return `${staff}: ${action}`;
  }
}
