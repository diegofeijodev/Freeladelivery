import { REGISTRATION_STATUSES } from '../codes';
import { StaffDecision, decide, submit } from '../status';

describe('situações do cadastro', () => {
  it('cadastro incompleto não recebe decisão', () => {
    for (const d of ['approve', 'request_changes', 'reject'] as const) expect(decide('draft', d)).toEqual({ error: 'NOT_SUBMITTED' });
  });
  it.each<[StaffDecision, string, string[]]>([
    ['approve', 'approved', ['submitted', 'changes_requested', 'rejected']],
    ['request_changes', 'changes_requested', ['submitted', 'changes_requested', 'approved', 'rejected']],
    ['reject', 'rejected', ['submitted', 'changes_requested', 'approved']],
  ])('%s leva a %s a partir de %s', (decision, to, from) => {
    for (const status of REGISTRATION_STATUSES.filter((s) => s !== 'draft')) {
      expect(decide(status, decision)).toEqual(from.includes(status) ? { to } : { error: 'REGISTRATION_CHANGED' });
    }
  });
  it('a pessoa envia rascunho e correção; repetir não muda nada; recusado não reabre sozinho', () => {
    expect(REGISTRATION_STATUSES.map(submit)).toEqual(['submit', 'already_sent', 'submit', 'already_sent', 'rejected']);
  });
});
