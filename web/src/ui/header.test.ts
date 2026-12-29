import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

const LINKS = [
  { href: '#valores', label: 'Valores', menuOnly: true },
  { href: '#perguntas', label: 'Perguntas' },
];

/** O número da equipe entra no código na hora do build: cada teste carrega o cabeçalho de novo. */
async function render(whatsapp: string) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SUPPORT_WHATSAPP', whatsapp);
  const { SiteHeader } = await import('./header');
  return renderToStaticMarkup(createElement(SiteHeader, { links: LINKS }));
}
const count = (html: string, text: string) => html.split(text).length - 1;

afterEach(() => vi.unstubAllEnvs());

it('sem número da equipe, não mostra o ícone do WhatsApp e o menu abre o e-mail', async () => {
  const html = await render('');
  expect(html).not.toContain('Falar com a equipe no WhatsApp');
  expect(html).not.toContain('wa.me');
  expect(html).toMatch(/href="mailto:[^"]+"[^>]*>Falar com a equipe</);
});

it('com número, o ícone e o menu abrem o WhatsApp da equipe', async () => {
  const html = await render('5511900000000');
  expect(html).toMatch(/href="https:\/\/wa\.me\/5511900000000[^"]*"[^>]*aria-label="Falar com a equipe no WhatsApp"/);
  expect(html).toMatch(/href="https:\/\/wa\.me\/5511900000000[^"]*"[^>]*>Falar com a equipe</);
  expect(html).not.toContain('mailto:');
});

it('atalho para o que já está na primeira tela fica só no menu', async () => {
  const html = await render('');
  expect([count(html, '>Valores<'), count(html, '>Perguntas<')]).toEqual([1, 2]);
});
