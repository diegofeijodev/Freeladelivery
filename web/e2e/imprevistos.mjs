/**
 * O que dá errado no celular de verdade: gesto de voltar, sessão que vence com o formulário aberto, CEP lento, internet que
 * para no meio do envio. Cria uma conta e exclui no fim.
 */
import { SITE, check, createAccount, launch, look, makePerson, pdf, phone } from './apoio.mjs';

const problems = [];
const person = makePerson();
const browser = await launch();
const page = await phone(browser, problems);
const field = (label) => page.getByLabel(label, { exact: true });
const save = (path) => Promise.all([page.waitForURL(`**${path}`), page.getByRole('button', { name: 'Salvar e continuar' }).click()]);

try {
  console.log(`Conta (${person.name})`);
  await createAccount(page, person);
  await page.getByRole('checkbox', { name: /Motoboy/ }).check();
  await save('/cadastro/dados');

  await slowCep();
  await backGesture();
  await expiredSession();
  await brokenUpload();
  await deleteAccount();
  if (problems.length > 0) throw new Error(`Problemas encontrados:\n- ${problems.join('\n- ')}`);
  console.log('Tudo certo.');
} catch (error) {
  console.error(error.message);
  await look(page, 'parou-aqui', []).catch(() => undefined);
  process.exitCode = 1;
} finally {
  await browser.close();
}

async function slowCep() {
  console.log('CEP lento');
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route('**/v1/cep/*', async (route) => {
    await held;
    await route.continue();
  });
  await field('CPF').fill(person.cpf);
  await field('Data de nascimento').fill('05031995');
  await field('CEP de casa').fill('01310100');
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  const searching = page.getByText('Ainda procurando o endereço. Espere um instante.');
  await searching.first().waitFor();
  release();
  await field('Rua').waitFor();
  check((await searching.count()) === 0, 'o erro "Ainda procurando" some quando o endereço chega');
  await page.unroute('**/v1/cep/*');
  if (!(await field('Rua').inputValue())) await field('Rua').fill('Avenida Paulista');
  if (!(await field('Bairro').inputValue())) await field('Bairro').fill('Bela Vista');
  await field('Número').fill('100');
}

async function backGesture() {
  console.log('Gesto de voltar');
  await page.goBack();
  await page.waitForURL('**/cadastro/funcao');
  await save('/cadastro/dados');
  await field('Rua').waitFor();
  check((await field('CPF').inputValue()).replace(/\D/g, '') === person.cpf, 'o que foi digitado volta depois do gesto de voltar');
  check((await field('Número').inputValue()) === '100', 'inclusive o endereço');
  await look(page, 'rascunho-de-volta', problems);

  await page.getByRole('link', { name: 'Voltar', exact: true }).click();
  await page.getByRole('button', { name: 'Sair sem salvar' }).click();
  await page.waitForURL('**/cadastro/funcao');
  await save('/cadastro/dados');
  check((await field('CPF').inputValue()) === '', '"Sair sem salvar" descarta de verdade');
}

async function expiredSession() {
  console.log('Sessão que vence com o formulário aberto');
  await field('CPF').fill(person.cpf);
  await field('Data de nascimento').fill('05031995');
  await field('CEP de casa').fill('01310100');
  await field('Rua').waitFor();
  if (!(await field('Rua').inputValue())) await field('Rua').fill('Avenida Paulista');
  if (!(await field('Bairro').inputValue())) await field('Bairro').fill('Bela Vista');
  await field('Número').fill('250');
  await page.context().clearCookies();
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  await signInAgain('/cadastro/dados');
  await field('Rua').waitFor();
  check((await field('Número').inputValue()) === '250', 'depois de entrar de novo, o que foi digitado continua lá');
  await save('/cadastro/cnh-e-moto');
}

async function signInAgain(path) {
  await page.waitForURL('**/entrar?voltar=*');
  await page.getByLabel('WhatsApp ou e-mail').fill(person.email);
  await page.getByLabel('Senha', { exact: true }).fill(person.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL(`**${path}`);
}

async function brokenUpload() {
  console.log('Envio que para no meio');
  await page.goto(`${SITE}/cadastro/documentos`, { waitUntil: 'networkidle' });
  const block = page.locator('#cnh');
  const choose = async (file) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), block.getByRole('button', { name: 'Escolher PDF' }).click()]);
    await chooser.setFiles(file);
  };
  const big = pdf('cnh.pdf');
  big.buffer = Buffer.concat([big.buffer, Buffer.alloc(3 * 1024 * 1024, 32)]);
  const network = await page.context().newCDPSession(page);
  await network.send('Network.enable');
  const speed = (uploadThroughput) =>
    network.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput });

  await speed(200 * 1024);
  await choose(big);
  await block.getByText(/^Enviando [1-9]\d?%$/).waitFor();
  check(await page.evaluate(() => document.activeElement?.getAttribute('role') === 'status'), 'o foco acompanha o envio');
  await look(page, 'enviando', problems);
  await block.getByRole('button', { name: /^Cancelar o envio/ }).click();
  await block.getByRole('button', { name: 'Escolher PDF' }).waitFor();
  check((await block.getByText('Enviado').count()) === 0, 'cancelar volta para a escolha do arquivo');

  await speed(-1);
  await page.context().clearCookies();
  await choose(pdf('cnh.pdf'));
  await signInAgain('/cadastro/documentos');
  check(true, 'sessão vencida no envio manda entrar e volta para os documentos');
  await choose(pdf('cnh.pdf'));
  await block.getByText('Enviado', { exact: true }).waitFor();
  check(true, 'depois de entrar, o arquivo vai');
}

async function deleteAccount() {
  await page.goto(`${SITE}/painel/excluir`, { waitUntil: 'networkidle' });
  await page.getByLabel('Sua senha').fill(person.password);
  await page.getByRole('button', { name: 'Excluir meu cadastro' }).click();
  await page.getByRole('heading', { name: 'Cadastro excluído' }).waitFor();
}
