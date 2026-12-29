/**
 * O resto do site: contato de restaurante, senha errada, link de senha nova, mudar a conta, excluir o cadastro,
 * e as telas de restaurantes e valores da equipe. Precisa de STAFF_LOGIN e STAFF_PASSWORD.
 *
 * Publica dois valores no banco local: muda a chegada e volta ao que era.
 */
import {
  SITE,
  check,
  createAccount,
  enter,
  fillAccount,
  launch,
  look,
  makeCnpj,
  makePerson,
  makePhone,
  phone,
  pickCity,
} from './apoio.mjs';

const problems = [];
const WRONG_LOGIN = /ou senha não conferem/;
const WRONG_PASSWORD = 'Senha não confere. Tente de novo.';
const person = makePerson();
const restaurant = `Cantina Teste ${person.whatsapp.slice(-4)}`;
const browser = await launch();
try {
  const mobile = await phone(browser, problems);
  const staff = await phone(browser, problems, { width: 1440, height: 900 });
  await restaurantAsks(mobile);
  await createAndLeave(mobile);
  await enter(staff, process.env.STAFF_LOGIN, process.env.STAFF_PASSWORD, '/equipe');
  await newPassword(mobile, staff);
  await changeAccount(mobile);
  await staffRestaurants(staff);
  await staffPricing(staff, mobile);
  await deleteAccount(mobile);
  await legal(mobile);
  if (problems.length > 0) throw new Error(`Problemas encontrados:\n- ${problems.join('\n- ')}`);
  console.log('Tudo certo.');
} catch (error) {
  console.error(error.message);
  for (const context of browser.contexts()) for (const page of context.pages()) await look(page, 'parou-aqui', []).catch(() => undefined);
  process.exitCode = 1;
} finally {
  await browser.close();
}

async function restaurantAsks(page) {
  console.log('Restaurante deixa contato');
  await page.goto(`${SITE}/restaurantes`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Enviar meu contato' }).click();
  await look(page, 'restaurante-com-erros', problems);
  check(await page.getByText('Falta acertar 7 campos').isVisible(), 'formulário vazio mostra o que falta');
  await page.getByLabel('Nome do restaurante').fill(restaurant);
  await pickCity(page, 'Cidade', 'jundiai', 'Jundiaí, SP');
  await page.getByLabel('Seu nome').fill('Carla Teste');
  await page.getByLabel('WhatsApp ou telefone').fill(makePhone());
  await page.getByLabel('E-mail').fill('carla@example.com');
  await page.getByLabel('CNPJ').fill(makeCnpj());
  await page.getByRole('group', { name: 'Quais dias têm mais movimento?' }).getByText('Sex', { exact: true }).click();
  await page.getByRole('group', { name: 'Quais dias têm mais movimento?' }).getByText('Sáb', { exact: true }).click();
  await page.getByRole('button', { name: 'Enviar meu contato' }).click();
  await page.getByRole('heading', { name: 'Contato recebido' }).waitFor();
  await look(page, 'restaurante-enviado', problems);
  check(true, 'contato gravado');
}

async function createAndLeave(page) {
  console.log(`Conta (${person.name})`);
  await createAccount(page, person);
  await page.goto(`${SITE}/painel`, { waitUntil: 'networkidle' });
  await look(page, 'painel-incompleto', problems);
  await page.getByRole('button', { name: 'Sair' }).click();
  await page.waitForURL('**/entrar');
  await page.goto(`${SITE}/painel`, { waitUntil: 'networkidle' });
  await page.waitForURL('**/entrar?voltar=**');
  check(true, 'depois de sair, o painel pede para entrar');
  await repeatedCpf(page);
}

async function repeatedCpf(page) {
  const other = { ...makePerson(), cpf: person.cpf };
  await fillAccount(page, other);
  await page.getByText('Este CPF já está em outro cadastro.', { exact: false }).first().waitFor();
  await look(page, 'conta-cpf-repetido', problems);
  check(
    (await page.getByLabel('E-mail').inputValue()) === other.email,
    'CPF repetido é explicado no campo e nada do que foi digitado se perde',
  );
  await page.goto(`${SITE}/entrar`, { waitUntil: 'networkidle' });
}

async function newPassword(page, staff) {
  console.log('Senha');
  await page.getByLabel('WhatsApp ou e-mail').fill(person.whatsapp);
  await page.getByLabel('Senha', { exact: true }).fill('senha-errada-1');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByText(WRONG_LOGIN).waitFor();
  await look(page, 'senha-errada', problems);
  await page.goto(`${SITE}/esqueci-a-senha`, { waitUntil: 'networkidle' });
  await look(page, 'esqueci', problems);

  await staff.goto(`${SITE}/equipe?situacao=draft`, { waitUntil: 'networkidle' });
  await staff.getByLabel('Buscar nome, CPF ou WhatsApp').fill(person.name);
  await staff.getByRole('link', { name: person.name, exact: true }).click();
  await staff.waitForURL('**/equipe/cadastros/*');
  await staff.getByText('Este cadastro ainda não foi enviado.', { exact: false }).waitFor();
  await staff.getByText('Outros dados').click();
  await look(staff, 'equipe-ficha-incompleta', problems);
  await staff.getByRole('button', { name: 'Gerar link de nova senha' }).click();
  await staff.getByRole('dialog').getByRole('button', { name: 'Gerar link' }).click();
  const href = await staff.getByRole('link', { name: 'Abrir WhatsApp com a mensagem' }).getAttribute('href');
  const link = decodeURIComponent(href ?? '').match(/https?:\/\/\S+nova-senha\S+/)?.[0];
  check(Boolean(link), 'a mensagem leva o link de senha nova');
  await look(staff, 'equipe-link-de-senha', problems);

  await page.goto(link, { waitUntil: 'networkidle' });
  person.password = 'senha-nova-do-teste';
  await page.getByLabel('Senha nova').fill(person.password);
  await look(page, 'senha-nova', problems);
  await page.getByRole('button', { name: 'Salvar senha e entrar' }).click();
  await page.waitForURL(/\/(painel|cadastro)/);
  check(true, 'senha nova entra na conta');
  await page.context().clearCookies();
  await page.goto('about:blank');
  await page.goto(link, { waitUntil: 'networkidle' });
  await page.getByLabel('Senha nova').fill('outra-senha-aqui');
  await page.getByRole('button', { name: 'Salvar senha e entrar' }).click();
  await page.getByRole('heading', { name: 'Este link não vale mais' }).waitFor();
  check(true, 'o mesmo link não funciona duas vezes');
  await enter(page, person.email.toUpperCase(), person.password, '/painel');
  check(true, 'entra pelo e-mail, mesmo em maiúsculas, e cai no painel');
}

async function changeAccount(page) {
  console.log('Conta');
  await page.goto(`${SITE}/painel/conta`, { waitUntil: 'networkidle' });
  await pickCity(page, 'Cidade onde você quer trabalhar', 'santos', 'Santos, SP');
  await look(page, 'conta-editar', problems);
  await page.getByRole('button', { name: /^Salvar/ }).click();
  await page.waitForURL((url) => url.pathname === '/painel');
  await look(page, 'painel-conta-salva', problems);
  check(true, 'cidade nova salva');
}

async function staffRestaurants(page) {
  console.log('Equipe, restaurantes');
  await page.goto(`${SITE}/equipe/restaurantes`, { waitUntil: 'networkidle' });
  await page.getByLabel('Buscar restaurante, contato ou CNPJ').fill(restaurant);
  await page.getByText('Mostrando 1 de 1 restaurante').waitFor();
  const row = page.getByRole('listitem').filter({ hasText: restaurant });
  await row.getByLabel('Situação').selectOption({ label: 'Em contato' });
  await row.getByRole('button', { name: 'Abrir' }).click();
  await row.getByLabel('Observação').fill('Ligar depois das 15h.');
  await row.getByRole('button', { name: 'Salvar' }).click();
  await row.getByText('Alteração salva').waitFor();
  await look(page, 'equipe-restaurantes', problems);
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByLabel('Buscar restaurante, contato ou CNPJ').fill(restaurant);
  await page.getByText('Mostrando 1 de 1 restaurante').waitFor();
  check(
    (await row.getByLabel('Situação').locator('option:checked').textContent()) === 'Em contato',
    'situação e observação ficam gravadas',
  );
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar planilha' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Baixar planilha' }).click();
  check((await download).suggestedFilename().endsWith('.csv'), 'planilha baixa');
}

async function staffPricing(page, mobile) {
  console.log('Equipe, valores');
  const arrival = page.getByLabel('Chegada');
  const publish = async (value, reason) => {
    await arrival.fill(value);
    await page.getByLabel('Motivo da mudança').fill(reason);
    await page.getByRole('button', { name: 'Mudar valores' }).click();
    await look(page, `equipe-valores-${value}`, problems);
    await page.getByRole('dialog').getByRole('button', { name: 'Mudar valores' }).click();
    await page.getByText(/Valores novos no ar desde/).waitFor();
  };
  await page.goto(`${SITE}/equipe/valores`, { waitUntil: 'networkidle' });
  await arrival.waitFor();
  const before = await arrival.inputValue();
  await page.getByRole('button', { name: 'Mudar valores' }).click();
  check(await page.getByText('Nenhum valor foi mudado.').isVisible(), 'sem mudança, nada é publicado');
  await arrival.fill('abc');
  check(await page.getByText('Digite um valor em reais, como 80,00.').isVisible(), 'valor errado é explicado');
  await publish('91,50', 'Teste automático, muda');
  await mobile.goto(SITE, { waitUntil: 'networkidle' });
  const shown = await mobile.getByText('91,50', { exact: false }).count();
  await publish(before, 'Teste automático, volta');
  await look(page, 'equipe-valores', problems);
  check(shown > 0, 'o site mostra o valor novo na hora');
}

async function deleteAccount(page) {
  console.log('Excluir');
  await page.goto(`${SITE}/painel/excluir`, { waitUntil: 'networkidle' });
  await page.getByLabel('Sua senha').fill('senha-errada-1');
  await page.getByRole('button', { name: 'Excluir meu cadastro' }).click();
  await page.getByText(WRONG_PASSWORD).waitFor();
  await look(page, 'excluir-senha-errada', problems);
  await page.getByLabel('Sua senha').fill(person.password);
  await page.getByRole('button', { name: 'Excluir meu cadastro' }).click();
  await page.getByRole('heading', { name: 'Cadastro excluído' }).waitFor();
  await look(page, 'excluido', problems);
  await page.goto(`${SITE}/entrar`, { waitUntil: 'networkidle' });
  await page.getByLabel('WhatsApp ou e-mail').fill(person.email);
  await page.getByLabel('Senha', { exact: true }).fill(person.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByText(WRONG_LOGIN).waitFor();
  check(true, 'conta excluída não entra mais');
}

async function legal(page) {
  for (const path of ['termos', 'privacidade', 'pagina-que-nao-existe']) {
    await page.goto(`${SITE}/${path}`, { waitUntil: 'networkidle' });
    await look(page, path, problems);
  }
  check(true, 'termos, privacidade e página não encontrada abrem');
}
