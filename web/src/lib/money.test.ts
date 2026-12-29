import { describe, expect, it } from 'vitest';
import { brl, brlShort, parseBrl } from './money';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');

describe('dinheiro', () => {
  it('título só tira o centavo quando ele é zero', () => {
    expect([8000, 8050, 123400].map((cents) => plain(brlShort(cents)))).toEqual(['R$ 80', 'R$ 80,50', 'R$ 1.234']);
    expect(plain(brl(8000))).toBe('R$ 80,00');
  });

  it('texto que não é dinheiro devolve nulo', () => {
    expect(['1.234,56', '80', 'R$ 5,5', '5.0', 'abc'].map(parseBrl)).toEqual([123456, 8000, 550, null, null]);
  });
});
