/**
 * Percorre o caminho que importa, num celular simulado: a pessoa cria a conta, preenche tudo, envia os documentos,
 * e a equipe confere e aprova. Precisa da API (3017), do site (3027) e do banco local no ar.
 *
 *   STAFF_LOGIN=… STAFF_PASSWORD=… yarn e2e
 *   SHOTS=/pasta yarn e2e      guarda uma foto de cada tela
 */
import { CEP, SITE, check, enter, launch, look, makePerson, makePhone, pdf, phone, photo } from './apoio.mjs';

const problems = [];
const person = makePerson();

const browser = await launch();
try {
  await signUpAndSend();
  if (process.env.STAFF_LOGIN) await staffApproves();
  else console.log('Sem STAFF_LOGIN: a parte da equipe não foi testada.');
  if (problems.length > 0) throw new Error(`Problemas encontrados:\n- ${problems.join('\n- ')}`);
  console.log('Tudo certo.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}

/** Os dois textos que a pessoa aceita abrem dali mesmo, sem perder o que ela digitou. */
async function legalLinks(page) {
  for (const [link, title] of [
    ['termos de uso', 'Termos de uso'],
    ['política de privacidade', 'Política de privacidade'],
  ]) {
    const [tab] = await Promise.all([
      page.context().waitForEvent('page'),
      page.getByRole('main').getByRole('link', { name: link }).click(),
    ]);
    await tab.getByRole('heading', { level: 1, name: title }).waitFor();
    await look(tab, link.replaceAll(' ', '-'), problems);
    await tab.close();
  }
  check(true, 'termos e política abrem ao lado do aceite');
}

async function signUpAndSend() {
  console.log(`Motoboy (${person.name})`);
  const page = await phone(browser, problems);
  const next = async (path, button = 'Salvar e continuar') => {
    await page.getByRole('button', { name: button }).click();
    await page.waitForURL(`**${path}`);
  };

  await page.goto(SITE, { waitUntil: 'networkidle' });
  check((await page.getByText(/CNH|EAR/).count()) === 0, 'a página inicial não fala de carteira');
  await page.getByRole('button', { name: 'Abrir menu' }).click();
  await look(page, 'menu', problems);
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Dúvidas' }).click();
  await page.waitForURL('**/#duvidas');
  const [title, bar] = [await page.getByRole('heading', { name: 'Dúvidas' }).boundingBox(), await page.getByRole('banner').boundingBox()];
  check(title.y >= bar.y + bar.height && title.y < 200, 'o atalho do menu para no título, sem o cabeçalho por cima');
  await page.getByRole('button', { name: 'Começar cadastro' }).first().click();
  const empty = 'Digite seu WhatsApp com DDD.';
  check((await page.locator('#campo-whatsapp-erro').innerText()) === empty, 'campo vazio explica o que fazer');
  check((await page.locator('#comecar').getByRole('alert').innerText()) === empty, 'o leitor de tela também ouve o que faltou');
  await page.getByLabel('WhatsApp com DDD').fill(person.whatsapp);
  await page.getByRole('button', { name: 'Começar cadastro' }).first().dblclick();
  const cep = page.getByLabel('Agora, o CEP de casa');
  await cep.waitFor();
  check((await page.locator('#campo-cep-erro').count()) === 0, 'dois toques seguidos não acusam erro na pergunta do CEP');
  check(await cep.evaluate((input) => input === document.activeElement), 'depois do WhatsApp vem o CEP, com o cursor nele');
  await look(page, 'capa-cep', problems);
  await page.waitForTimeout(600); // Antes disso, o toque com o campo vazio conta como o segundo de um toque duplo.
  await page.getByRole('button', { name: 'Continuar' }).click();
  check((await page.locator('#campo-cep-erro').innerText()) === 'Digite o CEP com 8 números.', 'CEP vazio explica o que fazer');
  await page.locator('#comecar').getByRole('button', { name: 'Voltar' }).click();
  check(
    (await page.getByLabel('WhatsApp com DDD').inputValue()).replace(/\D/g, '') === person.whatsapp,
    'dá para voltar e o número continua lá',
  );
  await page.getByRole('button', { name: 'Começar cadastro' }).first().click();
  await cep.waitFor();
  await page.goBack();
  await page.getByLabel('Seu WhatsApp com DDD').waitFor();
  check(new URL(page.url()).pathname === '/', 'o gesto de voltar no CEP volta para o WhatsApp, sem sair do site');
  await page.getByRole('button', { name: 'Começar cadastro' }).first().click();
  await cep.fill(CEP);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL('**/cadastro');
  check(await page.getByText('01310-100').isVisible(), 'o CEP segue para "Crie sua conta"');
  check(
    (await page.getByText(/^\(\d\d\) 9\d{4}-\d{4}$/).innerText()).replace(/\D/g, '') === person.whatsapp,
    'o WhatsApp segue para "Crie sua conta"',
  );
  await legalLinks(page);

  await page.getByRole('button', { name: 'Criar conta' }).click();
  await look(page, 'conta-com-erros', problems);
  check(await page.getByText(/^Falta acertar \d campos$/).isVisible(), 'conta vazia mostra o que falta');
  check((await page.getByLabel('Cidade onde você quer trabalhar').count()) === 0, 'a cidade não é pedida: ela vem do CEP');
  await page.getByLabel('Nome completo').fill(person.name);
  await page.getByLabel('CPF').fill(person.cpf);
  await page.getByLabel('E-mail').fill(person.email);
  await page.getByLabel('Senha', { exact: true }).fill(person.password);
  await page.getByRole('checkbox', { name: /Li e aceito/ }).check();
  await page.getByRole('checkbox', { name: /avisos de vaga/ }).check();
  await look(page, 'conta', problems);
  await next('/painel', 'Criar conta');
  await page.getByRole('heading', { name: 'Sua conta está pronta' }).waitFor();
  check(await page.getByText('Ainda não abrimos vagas em São Paulo, SP.').isVisible(), 'a cidade veio do CEP');
  const missing = page.getByRole('region', { name: 'Falta para ver vaga' });
  check(
    (await missing.getByRole('listitem').count()) === 6 && (await missing.getByRole('link').count()) === 1,
    'o painel diz o que falta para ver vaga, e só "Sua função" abre',
  );
  await look(page, 'painel-conta-nova', problems);
  await page.getByRole('link', { name: 'Completar cadastro' }).click();
  await page.waitForURL('**/cadastro/funcao');

  await look(page, 'funcao', problems);
  check(await page.getByRole('checkbox', { name: /Motoboy/ }).isChecked(), 'motoboy já vem marcado para quem começou pela página inicial');
  await next('/cadastro/dados');

  check((await page.getByLabel('CPF').inputValue()).replace(/\D/g, '') === person.cpf, 'o CPF já vem da criação da conta');
  await page.waitForFunction(() => /Paulista/.test(document.getElementById('campo-address-street')?.value ?? ''));
  check((await page.getByLabel('Bairro').inputValue()) === 'Bela Vista', 'rua, bairro e cidade já vêm do CEP da conta');
  await page.getByRole('link', { name: 'Voltar', exact: true }).click();
  await page.waitForURL('**/cadastro/funcao');
  await next('/cadastro/dados');
  await page.waitForFunction(() => /Paulista/.test(document.getElementById('campo-address-street')?.value ?? ''));
  check(true, 'sair de "Seus dados" sem digitar nada não pergunta');
  await page.getByLabel('Data de nascimento').fill('05031995');
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  await look(page, 'dados-sem-numero', problems);
  check(await page.getByText('Digite o número. Se não tiver, escreva S/N.').first().isVisible(), 'sem o número da casa não passa');
  await page.getByLabel('Número', { exact: true }).fill('1578');
  await look(page, 'dados', problems);
  await next('/cadastro/cnh-e-moto');

  await page.getByRole('region', { name: 'O que a lei pede do motoboy' }).locator('visible=true').waitFor();
  check(true, 'o que a lei pede da carteira aparece no cadastro completo do motoboy');
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  await look(page, 'cnh-e-moto-com-erros', problems);
  const pick = (group, option) => page.getByRole('group', { name: group }).getByText(option, { exact: true }).click();
  await page.getByLabel('Número da CNH').fill('12345678901');
  await pick('Categoria', 'AB');
  await page.getByLabel('Validade da CNH').fill('10112029');
  await page.getByLabel('Data em que você tirou a categoria A').fill('14062019');
  await pick('Sua CNH tem a EAR?', 'Sim');
  await pick('Curso de motofrete', 'Fiz e passei na prova');
  await pick('A moto é', 'Minha');
  await page.getByLabel('Marca e modelo').fill('Honda CG 160');
  await page.getByLabel('Ano da moto').fill('2021');
  await page.getByLabel('Placa', { exact: true }).fill('abc1d23');
  await pick('A placa é', 'De aluguel');
  await look(page, 'cnh-e-moto', problems);
  await next('/cadastro/disponibilidade');

  await page.getByRole('checkbox', { name: 'todos os dias, jantar' }).check();
  await page.getByRole('checkbox', { name: 'sábado, almoço' }).check();
  await page.getByText(/Até 7/).click();
  await look(page, 'horarios', problems);
  await next('/cadastro/recebimento');

  check((await page.getByLabel('CPF da chave').inputValue()).replace(/\D/g, '') === person.cpf, 'chave Pix já vem com o CPF');
  await page.getByLabel('Nome', { exact: true }).fill('Maria Teste');
  await page.getByLabel('Telefone com DDD').fill(person.whatsapp);
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  check(
    await page.getByText('Este é o seu número. Coloque o telefone de outra pessoa.').first().isVisible(),
    'emergência não aceita o próprio número',
  );
  await page.getByLabel('Telefone com DDD').fill(makePhone());
  await look(page, 'pix', problems);
  await next('/cadastro/documentos');

  const sendPhoto = async (kind, text) => {
    await page.locator(`input[data-kind="${kind}"]`).setInputFiles(await photo(page, text));
    await page.getByRole('button', { name: 'Usar esta foto' }).click();
    await page.getByRole('button', { name: 'Usar esta foto' }).waitFor({ state: 'detached' });
  };
  await look(page, 'documentos', problems);
  await sendPhoto('face_photo', 'rosto');
  await page.locator('input[data-kind="cnh_digital"]').setInputFiles(await photo(page, 'errado'));
  check(await page.getByText('Aqui precisa ser o PDF.', { exact: false }).isVisible(), 'foto no lugar do PDF é explicada');
  await page.locator('input[data-kind="cnh_digital"]').setInputFiles(pdf('cnh.pdf'));
  await page.locator('#cnh').getByText('Enviado').waitFor();
  await sendPhoto('crlv', 'crlv');
  await sendPhoto('course_proof', 'curso');
  await page.locator('#course_proof').getByText('Enviado').waitFor();
  await look(page, 'documentos-enviados', problems);
  await next('/cadastro/revisao');

  check((await page.getByText('Falta preencher').count()) === 0, 'revisão sem pendência');
  await look(page, 'revisao', problems);
  await next('/painel', 'Enviar cadastro');
  await page.getByRole('heading', { name: 'Recebemos seu cadastro' }).waitFor();
  await look(page, 'painel', problems);
  check(
    await page.getByText('Você não precisa fazer nada agora.', { exact: false }).isVisible(),
    'painel diz que a pessoa já fez a parte dela',
  );
  await page.context().close();
}

async function staffApproves() {
  console.log('Equipe');
  const page = await phone(browser, problems, { width: 1440, height: 900 });
  await enter(page, process.env.STAFF_LOGIN, process.env.STAFF_PASSWORD, '/equipe');
  await page.getByRole('heading', { name: 'Cadastros' }).waitFor();
  await page.getByLabel('Buscar nome, CPF ou WhatsApp').fill(person.cpf);
  await page.getByText('Mostrando 1 com estes filtros', { exact: false }).waitFor();
  await look(page, 'equipe-lista', problems);
  await page.getByRole('link', { name: person.name, exact: true }).click();
  await page.waitForURL('**/equipe/cadastros/*');
  const file = page.url();

  await page.getByRole('img', { name: /Foto do rosto de/ }).waitFor();
  await look(page, 'equipe-ficha', problems);
  await page.getByRole('button', { name: 'Aprovar cadastro' }).click();
  check(
    await page.getByText('Ainda não dá para aprovar. Falta: conferir foto do rosto', { exact: false }).isVisible(),
    'aprovar sem conferir é barrado e diz o que falta',
  );

  await page.getByRole('button', { name: 'Está certo' }).click();
  await page.getByRole('tab', { name: /^CNH/, selected: true }).waitFor();
  check(true, '"Está certo" passa sozinho para o próximo documento');
  await page.getByRole('button', { name: 'Está certo' }).click();
  await page.getByRole('tab', { name: /^CRLV/, selected: true }).waitFor();
  await page.getByRole('button', { name: 'Pedir outro' }).click();
  await page.getByText('Cortado', { exact: true }).click();
  await page.getByRole('button', { name: 'Pedir outro' }).click();
  await page.getByText('Pedimos outro', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Pedir correção' }).click();
  await look(page, 'equipe-pedir-correcao', problems);
  await page.getByRole('dialog').getByRole('button', { name: 'Pedir correção' }).click();
  await page.getByText(/Cadastro devolvido para correção por/).waitFor();
  const message = decodeURIComponent((await page.getByRole('link', { name: 'Abrir WhatsApp com a mensagem' }).getAttribute('href')) ?? '');
  check(
    message.includes(`wa.me/55${person.whatsapp}`) && message.includes('uma parte ficou de fora'),
    'WhatsApp abre no número certo e com o motivo',
  );
  await look(page, 'equipe-devolvido', problems);

  console.log('Motoboy corrige');
  const mobile = await phone(browser, problems);
  await enter(mobile, person.whatsapp, person.password, '/painel');
  await mobile.getByRole('heading', { name: 'Falta acertar 1 item' }).waitFor();
  await look(mobile, 'painel-corrigir', problems);
  await mobile.getByRole('link', { name: 'Corrigir agora' }).click();
  await mobile.waitForURL('**/painel/documentos#crlv');
  await look(mobile, 'painel-documentos', problems);
  await mobile.locator('input[data-kind="crlv"]').setInputFiles(await photo(mobile, 'crlv-novo'));
  await mobile.getByRole('button', { name: 'Usar esta foto' }).click();
  await mobile.locator('#crlv').getByText('Enviado hoje').waitFor();
  await mobile.getByRole('link', { name: 'Seu cadastro' }).click();
  await mobile.getByRole('button', { name: 'Enviar de novo' }).click();
  await mobile.getByRole('heading', { name: 'Recebemos seu cadastro' }).waitFor();
  check(true, 'corrigido e enviado de novo');

  console.log('Equipe aprova');
  await page.goto(file, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /^CRLV/, selected: true }).waitFor();
  await page.getByRole('button', { name: 'Está certo' }).click();
  await page.getByRole('tab', { name: /^Curso/, selected: true }).waitFor();
  await page.getByRole('button', { name: 'Está certo' }).click();
  for (const name of ['A CNH está no prazo', 'Vi a EAR na CNH', 'Vi o curso em Cursos Especializados'])
    await page.getByRole('checkbox', { name }).check();
  // A última conferência ainda está indo para a API.
  await page.getByText('Nada falta para aprovar.').waitFor();
  check(true, 'com tudo conferido, nada falta');
  await page.getByRole('button', { name: 'Aprovar cadastro' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Aprovar cadastro' }).click();
  await page.getByText(/Cadastro aprovado por/).waitFor();
  await look(page, 'equipe-aprovado', problems);

  await mobile.goto(`${SITE}/painel`, { waitUntil: 'networkidle' });
  check(await mobile.getByRole('heading', { name: 'Cadastro aprovado' }).isVisible(), 'motoboy vê a aprovação no painel');
  await look(mobile, 'painel-aprovado', problems);
  await page.context().close();
  await mobile.context().close();
}
