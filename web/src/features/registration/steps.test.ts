import { describe, expect, it } from 'vitest';
import { homePath, nextStep, pathAfterLogin, previousPath, resumePath, stepCount, stepOfSlug, stepsFor } from './steps';

describe('etapas do cadastro', () => {
  it('depois da conta, motoboy tem 7 etapas, as outras funções têm 6 e sem buraco na numeração', () => {
    expect(stepsFor(true)).toHaveLength(8);
    expect(stepsFor(false)).toHaveLength(7);
    expect(stepCount('functions', true)).toBe('Etapa 1');
    expect(stepCount('license', true)).toBe('Etapa 3 de 7');
    expect(stepCount('availability', false)).toBe('Etapa 3 de 6');
    expect(stepCount('review', true)).toBe('Etapa 7 de 7');
  });
  it('anda para frente e para trás pulando CNH e moto quando não é motoboy', () => {
    expect(nextStep('personal', true)).toBe('license');
    expect(nextStep('personal', false)).toBe('availability');
    expect(nextStep('documents', false)).toBe('review');
    expect(previousPath('availability', false)).toBe('/cadastro/dados');
    expect(previousPath('availability', true)).toBe('/cadastro/cnh-e-moto');
    expect(previousPath('functions', true)).toBe('/painel');
  });
  it('cada pessoa cai no lugar certo ao entrar', () => {
    expect(homePath({ is_staff: false })).toBe('/painel');
    expect(homePath({ is_staff: true })).toBe('/equipe');
    expect(resumePath('personal')).toBe('/cadastro/dados');
    expect(resumePath('review')).toBe('/cadastro/revisao');
    expect(resumePath(null)).toBe('/cadastro/revisao');
    expect(stepOfSlug('cnh-e-moto')).toBe('license');
    expect(stepOfSlug('nada')).toBeNull();
  });
  it('depois de entrar volta para onde estava, mas só dentro deste site e da própria área', () => {
    const ana = { is_staff: false, registration: { status: 'draft', next_step: 'license' as const } };
    const team = { is_staff: true, registration: null };
    expect(pathAfterLogin(ana, '/cadastro/documentos')).toBe('/cadastro/documentos');
    expect(pathAfterLogin(team, '/equipe/cadastros/abc?aba=crlv')).toBe('/equipe/cadastros/abc?aba=crlv');
    expect(pathAfterLogin(ana, '/equipe')).toBe('/painel');
    expect(pathAfterLogin(team, '/painel')).toBe('/equipe');
    for (const path of ['//golpe.test', 'https://golpe.test/painel', '/painelx', '', null]) {
      expect(pathAfterLogin(ana, path)).toBe('/painel');
    }
  });
});
