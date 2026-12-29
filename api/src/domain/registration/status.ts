import { RegistrationStatus } from './codes';

export type StaffDecision = 'approve' | 'request_changes' | 'reject';

const FROM: Record<StaffDecision, RegistrationStatus[]> = {
  approve: ['submitted', 'changes_requested', 'rejected'],
  request_changes: ['submitted', 'changes_requested', 'approved', 'rejected'],
  reject: ['submitted', 'changes_requested', 'approved'],
};
const TO: Record<StaffDecision, RegistrationStatus> = { approve: 'approved', request_changes: 'changes_requested', reject: 'rejected' };

/** Situação depois da decisão, ou o código do erro. Decisão repetida cai em REGISTRATION_CHANGED: a tela estava velha. */
export function decide(
  from: RegistrationStatus,
  decision: StaffDecision,
): { to: RegistrationStatus } | { error: 'NOT_SUBMITTED' | 'REGISTRATION_CHANGED' } {
  if (from === 'draft') return { error: 'NOT_SUBMITTED' };
  return FROM[decision].includes(from) ? { to: TO[decision] } : { error: 'REGISTRATION_CHANGED' };
}

/** Enviar de novo o que já foi enviado não muda nada. Cadastro recusado só reabre pela equipe. */
export function submit(from: RegistrationStatus): 'submit' | 'already_sent' | 'rejected' {
  if (from === 'rejected') return 'rejected';
  return from === 'draft' || from === 'changes_requested' ? 'submit' : 'already_sent';
}
