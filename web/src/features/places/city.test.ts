import { describe, expect, it } from 'vitest';
import { sourceFrom } from '@/features/account/signup-draft';
import { onlyMatch } from './city';

const CITIES = [
  { id: 1, name: 'Santa Inês', state: 'BA' },
  { id: 2, name: 'Santa Inês', state: 'MA' },
  { id: 3, name: 'Jundiaí', state: 'SP' },
  { id: 4, name: 'Jundiaí do Sul', state: 'PR' },
];

describe('sair do campo sem escolher na lista', () => {
  it('escolhe quando só uma cidade tem o nome, sem acento e com ou sem o estado', () => {
    expect(onlyMatch('jundiai', CITIES)?.id).toBe(3);
    expect(onlyMatch('Santa Ines, MA', CITIES)?.id).toBe(2);
  });
  it('não adivinha quando há mais de uma ou nenhuma', () => {
    expect(onlyMatch('santa inês', CITIES)).toBeNull();
    expect(onlyMatch('jundi', CITIES)).toBeNull();
  });
});

describe('origem do cadastro', () => {
  it('junta origem e campanha, e ignora link sem elas', () => {
    expect(sourceFrom('?utm_source=instagram&utm_campaign=motoboy-jundiai')).toBe('instagram/motoboy-jundiai');
    expect(sourceFrom('?utm_source=google')).toBe('google');
    expect(sourceFrom('?x=1')).toBeNull();
  });
});
