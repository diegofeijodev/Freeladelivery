/**
 * O que dá errado no celular de verdade: gesto de voltar, sessão que vence com o formulário aberto, CEP lento, internet que
 * para no meio do envio. Cria uma conta e exclui no fim.
 */
import { CEP, SITE, check, fillAccount, launch, look, makePerson, pdf, phone, pickCity } from './apoio.mjs';

const problems = [];
const person = makePerson();
const browser = await launch();
const page = await phone(browser, problems);
const field = (label) => page.getByLabel(label, { exact: true });
const save = (path) => Promise.all([page.waitForURL(`**${path}`), page.getByRole('button', { name: 'Salvar e continuar' }).click()]);

try {
  console.log(`Conta (${person.name})`);
  await cepDown();
  await page.goto(`${SITE}/cadastro/funcao`, { waitUntil: 'networkidle' });
  await page.getByRole('checkbox', { name: /Motoboy/ }).check();
  await slowCep();
  await otherHouse();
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

/** A API responde assim quando os serviços de CEP não respondem. Só a primeira resposta é fingida. */
async function cepDown() {
  console.log('Busca de CEP fora do ar ao criar a conta');
  const message = 'Não descobrimos a cidade por este CEP. Escolha na lista.';
  const headers = { 'access-control-allow-origin': SITE, 'access-control-allow-credentials': 'true' };
  await page.route(
    '**/v1/auth/signup',
    (route) =>
      route.fulfill({
        status: 422,
        headers,
        json: { error: { code: 'VALIDATION_ERROR', message: 'Confira os campos marcados.', fields: { city_id: message } } },
      }),
    { times: 1 },
  );
  await fillAccount(page, person);
  await page.getByText(message).first().waitFor();
  await look(page, 'conta-sem-cep', problems);
  await pickCity(page, 'Cidade onde você quer trabalhar', 'campinas', 'Campinas, SP');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.waitForURL('**/painel');
  await page.getByText('Ainda não abrimos vagas em Campinas, SP.').waitFor();
  check(true, 'sem a busca, a pessoa escolhe a cidade e a conta sai');
}

async function slowCep() {
  console.log('CEP lento');
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route('**/v1/cep/*', async (route) => {
    await held;
    await route.continue();
  });
  await save('/cadastro/dados');
  await field('Data de nascimento').fill('05031995');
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

/** Trocou o CEP e a busca caiu: a rua e o número da casa antiga não podem ser salvos com o CEP novo. */
async function otherHouse() {
  console.log('CEP de outra casa, com a busca fora do ar');
  const headers = { 'access-control-allow-origin': SITE, 'access-control-allow-credentials': 'true' };
  const json = { error: { code: 'RATE_LIMITED', message: 'Muitas tentativas. Espere um minuto e tente de novo.' } };
  await page.route('**/v1/cep/*', (route) => route.fulfill({ status: 429, headers, json }));
  await field('CEP de casa').fill('13201002');
  await page.getByText('A busca do CEP não respondeu. Escreva o endereço.').waitFor();
  const left = await Promise.all(['Rua', 'Número', 'Bairro', 'Cidade'].map((label) => field(label).inputValue()));
  check(left.join('') === '', 'nada do endereço antigo sobra nos campos');
  await page.unroute('**/v1/cep/*');
  await field('CEP de casa').fill(CEP);
  await page.waitForFunction(() => /Paulista/.test(document.getElementById('campo-address-street')?.value ?? ''));
  await field('Número').fill('100');
}

async function backGesture() {
  console.log('Gesto de voltar');
  await page.goBack();
  await page.waitForURL('**/cadastro/funcao');
  await save('/cadastro/dados');
  await field('Rua').waitFor();
  check((await field('Data de nascimento').inputValue()) === '05/03/1995', 'o que foi digitado volta depois do gesto de voltar');
  check((await field('Número').inputValue()) === '100', 'inclusive o endereço');
  await look(page, 'rascunho-de-volta', problems);

  await page.getByRole('link', { name: 'Voltar', exact: true }).click();
  await page.getByRole('button', { name: 'Sair sem salvar' }).click();
  await page.waitForURL('**/cadastro/funcao');
  await save('/cadastro/dados');
  check((await field('Data de nascimento').inputValue()) === '', '"Sair sem salvar" descarta de verdade');
  await field('Rua').waitFor();
  await page.getByRole('link', { name: 'Voltar', exact: true }).click();
  await page.waitForURL('**/cadastro/funcao');
  check(true, 'endereço que veio sozinho não conta como mudança: sair não pergunta nada');
  await save('/cadastro/dados');
}

async function expiredSession() {
  console.log('Sessão que vence com o formulário aberto');
  await field('Data de nascimento').fill('05031995');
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
  // Só devolve a velocidade depois que o navegador largou o envio: antes disso o resto do arquivo sairia de uma vez.
  const dropped = page.waitForEvent('requestfailed', (request) => request.url().includes('/documents/'));
  await block.getByRole('button', { name: /^Cancelar o envio/ }).click();
  await dropped;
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

  // A API guarda o arquivo novo, mas a resposta não chega antes do "Cancelar".
  let stored;
  const saved = new Promise((resolve) => (stored = resolve));
  const hold = async (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    await route.fetch();
    stored();
  };
  await page.route('**/v1/registration/documents/*', hold);
  await block.getByRole('button', { name: /^Trocar/ }).click();
  await choose(pdf('cnh-nova.pdf'));
  await saved;
  await block.getByRole('button', { name: /^Cancelar o envio/ }).click();
  await block.getByText('Enviado', { exact: true }).waitFor();
  check((await block.getByRole('button', { name: 'Deixar como está' }).count()) === 0, 'cancelar tarde demais mostra o arquivo que ficou');
  await page.unroute('**/v1/registration/documents/*', hold);
}

async function deleteAccount() {
  await page.goto(`${SITE}/painel/excluir`, { waitUntil: 'networkidle' });
  await page.getByLabel('Sua senha').fill(person.password);
  await page.getByRole('button', { name: 'Excluir meu cadastro' }).click();
  await page.getByRole('heading', { name: 'Cadastro excluído' }).waitFor();
}
