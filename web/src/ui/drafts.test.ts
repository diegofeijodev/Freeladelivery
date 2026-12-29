import { beforeEach, describe, expect, it } from 'vitest';
import { draftOf, dropAllDrafts, dropDraft, keepDraft } from './drafts';

describe('rascunho do que não foi salvo', () => {
  beforeEach(dropAllDrafts);
  const saved = { cpf: '', motorcycle: { plate: '', model: '' }, slots: ['fri_dinner'] };

  it('guarda só o que mudou, e o que não mudou volta como estiver salvo', () => {
    keepDraft('ana:personal', saved, { ...saved, motorcycle: { plate: 'ABC1D23', model: '' } });
    expect(draftOf('ana:personal')).toEqual({ motorcycle: { plate: 'ABC1D23', model: '' } });
  });
  it('voltar ao valor salvo apaga o rascunho', () => {
    keepDraft('ana:personal', saved, { ...saved, cpf: '529' });
    keepDraft('ana:personal', saved, { ...saved });
    expect(draftOf('ana:personal')).toBeUndefined();
  });
  it('não mistura pessoas nem etapas, e some quando mandam', () => {
    keepDraft('ana:personal', saved, { ...saved, cpf: '529' });
    keepDraft('ana:payout', saved, { ...saved, cpf: '111' });
    expect(draftOf('bia:personal')).toBeUndefined();
    dropDraft('ana:personal');
    expect([draftOf('ana:personal'), draftOf('ana:payout')]).toEqual([undefined, { cpf: '111' }]);
  });
  it('mudar o formulário depois não mexe no que foi guardado', () => {
    const typed = { ...saved, slots: ['sat_dinner'] };
    keepDraft('ana:availability', saved, typed);
    typed.slots.push('sun_dinner');
    expect(draftOf('ana:availability')).toEqual({ slots: ['sat_dinner'] });
  });
});
