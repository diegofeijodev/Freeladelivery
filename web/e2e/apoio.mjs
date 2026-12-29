/** Peças do teste de ponta a ponta: navegador, arquivos de mentira e números válidos inventados. */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

export const SITE = process.env.SITE ?? 'http://localhost:3027';
const SHOTS = process.env.SHOTS;

function browserPath() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const cache = join(homedir(), '.cache/ms-playwright');
  const found = existsSync(cache)
    ? readdirSync(cache)
        .filter((name) => name.startsWith('chromium_headless_shell-'))
        .sort()
        .map((name) => join(cache, name, 'chrome-headless-shell-linux64/chrome-headless-shell'))
        .filter(existsSync)
        .pop()
    : undefined;
  if (!found) throw new Error('Chromium não encontrado. Rode "npx playwright install chromium" ou informe CHROMIUM=/caminho.');
  return found;
}
export const launch = () => chromium.launch({ executablePath: browserPath() });

/** Celular com toque, 390 px. Erro de console derruba o teste, menos a resposta 4xx que o próprio teste provoca. */
export async function phone(browser, problems, viewport = { width: 390, height: 844 }) {
  const mobile = viewport.width < 800;
  const context = await browser.newContext({
    viewport,
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    locale: 'pt-BR',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (error) => problems.push(`erro na página ${page.url()}: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/status of 4\d\d/.test(message.text()))
      problems.push(`console em ${page.url()}: ${message.text().slice(0, 300)}`);
  });
  return page;
}

let count = 0;
/** Confere a rolagem lateral e, com SHOTS=pasta, guarda uma foto da tela. */
export async function look(page, name, problems) {
  await page.waitForTimeout(250);
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (extra > 0) problems.push(`rolagem lateral de ${extra}px em "${name}"`);
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({
    path: join(SHOTS, `${String(++count).padStart(2, '0')}-${name}.jpg`),
    type: 'jpeg',
    quality: 75,
    fullPage: true,
  });
}

/** CPF inventado com os dois dígitos certos. */
export function makeCpf() {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const digit = (list) => {
    const rest = (list.reduce((sum, n, i) => sum + n * (list.length + 1 - i), 0) * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const first = digit(base);
  return [...base, first, digit([...base, first])].join('');
}
export const makePhone = () => `119${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

/** Foto de verdade (JPG) desenhada no navegador. */
export async function photo(page, text) {
  const data = await page.evaluate((label) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 850 });
    const c = canvas.getContext('2d');
    c.fillStyle = '#cfe3d4';
    c.fillRect(0, 0, 1200, 850);
    c.fillStyle = '#123';
    c.font = '64px sans-serif';
    c.fillText(label, 80, 160);
    c.strokeRect(20, 20, 1160, 810);
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
  }, text);
  return { name: `${text}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(data, 'base64') };
}

/** O menor PDF que abre. */
export function pdf(name) {
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj${object}endobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 4\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 4/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(body, 'latin1') };
}

export function check(condition, message) {
  if (!condition) throw new Error(`não passou: ${message}`);
  console.log(`  ok  ${message}`);
}

const digitOf = (base, weights) => {
  const rest = base.reduce((sum, n, i) => sum + n * weights[i], 0) % 11;
  return rest < 2 ? 0 : 11 - rest;
};
/** CNPJ inventado com os dois dígitos certos. */
export function makeCnpj() {
  const base = [...Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)), 0, 0, 0, 1];
  const first = digitOf(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...base, first, digitOf([...base, first], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])].join('');
}

export function makePerson() {
  const whatsapp = makePhone();
  return {
    name: `Teste Automático ${whatsapp.slice(-4)}`,
    whatsapp,
    email: `teste.${whatsapp}@example.com`,
    password: 'moto-amarela-7',
    cpf: makeCpf(),
  };
}

export async function pickCity(page, label, typed, option) {
  await page.getByLabel(label).fill(typed);
  await page.getByRole('option', { name: option }).click();
}

export async function enter(page, login, password, path) {
  await page.goto(`${SITE}/entrar`, { waitUntil: 'networkidle' });
  await page.getByLabel('WhatsApp ou e-mail').fill(login);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL(`**${path}`);
}

/** Avenida Paulista, São Paulo. Existe de verdade: a API procura no serviço de CEP. */
export const CEP = '01310100';

/** Preenche "Crie sua conta" e toca no botão. */
export async function fillAccount(page, person) {
  await page.goto(`${SITE}/cadastro`, { waitUntil: 'networkidle' });
  await page.getByLabel('WhatsApp com DDD').fill(person.whatsapp);
  await page.getByLabel('CEP de casa').fill(CEP);
  await page.getByLabel('Nome completo').fill(person.name);
  await page.getByLabel('CPF').fill(person.cpf);
  await page.getByLabel('E-mail').fill(person.email);
  await page.getByLabel('Senha', { exact: true }).fill(person.password);
  await page.getByRole('checkbox', { name: /Li e aceito/ }).check();
  await page.getByRole('button', { name: 'Criar conta' }).click();
}

/** Cria a conta pela tela e para no painel. */
export async function createAccount(page, person) {
  await fillAccount(page, person);
  await page.waitForURL('**/painel');
}
