import { describe, expect, it } from 'vitest';
import { homePath, nextStep, pathAfterLogin, previousPath, stepCount, stepOfSlug, stepsFor } from './steps';

describe('etapas do cadastro', () => {
  it('motoboy tem 8 etapas, as outras funções têm 7 e sem buraco na numeração', () => {
    expect(stepsFor(true)).toHaveLength(8);
    expect(stepsFor(false)).toHaveLength(7);
    expect(stepCount('functions', true)).toBe('Etapa 2');
    expect(stepCount('license', true)).toBe('Etapa 4 de 8');
    expect(stepCount('availability', false)).toBe('Etapa 4 de 7');
  });
  it('anda para frente e para trás pulando CNH e moto quando não é motoboy', () => {
    expect(nextStep('personal', true)).toBe('license');
    expect(nextStep('personal', false)).toBe('availability');
    expect(nextStep('documents', false)).toBe('review');
    expect(previousPath('availability', false)).toBe('/cadastro/dados');
    expect(previousPath('availability', true)).toBe('/cadastro/cnh-e-moto');
  });
  it('cada pessoa cai no lugar certo ao entrar', () => {
    const at = (status: string, next_step: 'personal' | 'review' | null) =>
      homePath({ is_staff: false, registration: { status, next_step } });
    expect(at('draft', 'personal')).toBe('/cadastro/dados');
    expect(at('draft', 'review')).toBe('/cadastro/revisao');
    expect(at('changes_requested', 'personal')).toBe('/painel');
    expect(homePath({ is_staff: true, registration: null })).toBe('/equipe');
    expect(stepOfSlug('cnh-e-moto')).toBe('license');
    expect(stepOfSlug('nada')).toBeNull();
  });
  it('depois de entrar volta para onde estava, mas só dentro deste site e da própria área', () => {
    const ana = { is_staff: false, registration: { status: 'draft', next_step: 'license' as const } };
    const team = { is_staff: true, registration: null };
    expect(pathAfterLogin(ana, '/cadastro/documentos')).toBe('/cadastro/documentos');
    expect(pathAfterLogin(team, '/equipe/cadastros/abc?aba=crlv')).toBe('/equipe/cadastros/abc?aba=crlv');
    expect(pathAfterLogin(ana, '/equipe')).toBe('/cadastro/cnh-e-moto');
    expect(pathAfterLogin(team, '/painel')).toBe('/equipe');
    for (const path of ['//golpe.test', 'https://golpe.test/painel', '/painelx', '', null]) {
      expect(pathAfterLogin(ana, path)).toBe('/cadastro/cnh-e-moto');
    }
  });
});
