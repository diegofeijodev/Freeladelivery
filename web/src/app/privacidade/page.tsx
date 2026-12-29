import type { Metadata } from 'next';
import { COMPANY, Items, LegalPage, MailLink, type LegalSection } from '@/features/legal/legal-page';

export const metadata: Metadata = {
  title: 'Política de privacidade',
  description: 'Quais dados o Freela Delivery guarda, para que servem, quem vê e como apagar.',
};

/**
 * Segue a Política de Privacidade do Freela (versão 06/2026). Cada frase descreve o que o sistema faz hoje. Mudou o sistema,
 * muda aqui e nas versões de `lib/site.ts` e da API.
 */
const SECTIONS: LegalSection[] = [
  {
    id: 'para-quem',
    title: 'Para quem vale',
    body: (
      <>
        <p>Vale para quem cria conta, para quem deixa o contato de um restaurante e para quem só visita o site.</p>
        <p>
          O Freela Delivery é para maiores de 18 anos. Se você souber de um cadastro de menor de idade, escreva para <MailLink /> e nós
          apagamos.
        </p>
      </>
    ),
  },
  {
    id: 'dados-da-conta',
    title: 'O que guardamos quando você cria a conta',
    body: (
      <Items>
        {[
          'Nome, CPF, WhatsApp, e-mail, CEP e a cidade onde você quer trabalhar.',
          'Senha, embaralhada. Ninguém da equipe consegue ler.',
          'Aceites: qual texto você aceitou, a data, a hora e o endereço de internet (IP).',
          'Por qual divulgação você chegou, quando o link do anúncio diz.',
        ]}
      </Items>
    ),
  },
  {
    id: 'dados-do-cadastro',
    title: 'O que guardamos no cadastro completo',
    body: (
      <>
        <p>Só de quem decide completar o cadastro:</p>
        <Items>
          {[
            'Data de nascimento e as funções que você marcou.',
            'Endereço completo: CEP, rua, número, complemento, bairro e cidade.',
            'Horários em que você pode trabalhar.',
            'Chave Pix.',
            'Contato de emergência: nome e telefone.',
            'Foto do rosto.',
            'O que a equipe escreveu ao conferir, como o que falta corrigir.',
          ]}
        </Items>
        <p>Só de quem escolhe trabalhar de motoboy:</p>
        <Items>
          {[
            'CNH: número, categoria, validade, data em que tirou a categoria A, observação de atividade remunerada (EAR) e situação do curso de motofrete.',
            'Moto: modelo, ano, placa, tipo de placa, se é sua, alugada ou emprestada e se o dono autorizou o uso para entregas.',
            'Até que distância você entrega.',
            'Fotos e arquivos da CNH, do documento da moto e do comprovante do curso.',
          ]}
        </Items>
        <p>Se você desmarcar motoboy depois, esses dados continuam guardados até você excluir o cadastro.</p>
        <p>Não usamos a localização do seu celular.</p>
      </>
    ),
  },
  {
    id: 'dados-do-restaurante',
    title: 'O que guardamos de restaurantes',
    body: (
      <p>
        Nome do restaurante, CNPJ, nome de quem fala por ele, telefone, e-mail, cidade, o que o restaurante precisa e o que a equipe anotou
        sobre o contato. Usamos para entrar em contato sobre o Freela Delivery.
      </p>
    ),
  },
  {
    id: 'uso-do-site',
    title: 'O que fica registrado quando você usa o site',
    body: (
      <p>
        Dia, hora, parte do sistema que foi usada e o número interno da sua conta. Serve para achar erro e proteger o sistema. O que você
        digita não entra nesse registro.
      </p>
    ),
  },
  {
    id: 'para-que',
    title: 'Para que usamos e o que a lei permite',
    body: (
      <>
        <Items>
          {[
            'Criar a sua conta, conferir o cadastro, responder a você e, quando houver trabalho, chamar e pagar. É o que a lei chama de execução de contrato e dos passos antes dele.',
            'Mandar aviso de vaga pelo WhatsApp. Só com a sua autorização, que você retira quando quiser. Sem ela, a conta funciona do mesmo jeito, só sem os avisos.',
            'Evitar fraude e proteger contas, por exemplo travando a entrada depois de várias senhas erradas. É interesse legítimo nosso e de quem usa o site.',
            'Falar com o contato de emergência, só em caso de emergência, para proteger a sua vida e a sua saúde.',
            'Guardar a prova dos aceites e cumprir ordem de autoridade. É obrigação da lei e defesa de direitos.',
          ]}
        </Items>
        <p>Não vendemos seus dados e não usamos para anúncio.</p>
      </>
    ),
  },
  {
    id: 'decisoes',
    title: 'Foto do rosto e decisões',
    body: (
      <>
        <p>
          Uma pessoa da equipe olha a foto do rosto. Se você é motoboy, ela compara com a foto da CNH. Não usamos reconhecimento facial.
        </p>
        <p>
          O sistema mostra o que falta no cadastro. Quem aprova, pede correção ou recusa é sempre uma pessoa, e você pode pedir que a
          decisão seja revista.
        </p>
      </>
    ),
  },
  {
    id: 'quem-ve',
    title: 'Quem vê',
    body: (
      <>
        <p>
          Só a equipe do Freela Delivery abre os seus documentos, e cada abertura fica registrada com nome, data e hora. Nenhum restaurante
          vê os seus dados. Antes de isso mudar, esta página vai dizer o que ele passa a ver.
        </p>
        <p>Outras empresas guardam ou transportam dados para nós:</p>
        <Items>
          {[
            'Amazon Web Services: guarda o banco de dados, os documentos e as cópias de segurança em servidores no Brasil.',
            'Vercel: entrega as páginas do site. Recebe o endereço de internet (IP) de quem visita e pode usar servidores fora do Brasil. Não recebe o seu cadastro.',
            'ViaCEP e OpenCEP: acham a rua e a cidade pelo CEP. Recebem só o CEP que você digita, sem o seu nome.',
            'WhatsApp e Google: levam as mensagens que você troca com a equipe por WhatsApp e por e-mail. Também podem usar servidores fora do Brasil e têm as próprias políticas.',
          ]}
        </Items>
        <p>Podemos entregar dados a autoridades quando a lei ou a Justiça mandar.</p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: (
      <p>
        Usamos um só, para manter você dentro da sua conta. Ele vale por até 30 dias e some quando você toca em &quot;Sair&quot;. Não há
        cookie de anúncio nem de medição.
      </p>
    ),
  },
  {
    id: 'por-quanto-tempo',
    title: 'Por quanto tempo guardamos',
    body: (
      <>
        <p>Enquanto o seu cadastro existir. Ao trocar um documento, o arquivo antigo é apagado.</p>
        <p>
          Ao excluir o cadastro, seus dados e arquivos são apagados e isso não tem volta. Fica o histórico do que foi feito no cadastro, com
          a data e quem da equipe fez, sem o seu nome, telefone nem CPF. Quando houver trabalho e pagamento registrados, a lei pode exigir
          guardar parte dessas informações por mais tempo, e esta página vai dizer quais.
        </p>
        <p>
          As cópias de segurança do sistema podem ter esses dados por até 30 dias depois da exclusão. Passado o prazo, também são apagadas.
        </p>
        <p>
          A exclusão pela conta não alcança as conversas que você teve com a equipe por WhatsApp e por e-mail, nem as listas que a equipe
          baixou para trabalhar, com nome, contato, cidade, funções, horários, distância, categoria e validade da CNH e situação do
          cadastro. Para pedir que a equipe apague isso também, escreva para <MailLink />.
        </p>
        <p>
          O contato de restaurante fica guardado até alguém do restaurante pedir para apagar. No registro de uso do site, a parte mais
          antiga é apagada conforme ele cresce.
        </p>
      </>
    ),
  },
  {
    id: 'protecao',
    title: 'Como protegemos',
    body: (
      <>
        <Items>
          {[
            'O que vai do seu celular até nós passa por conexão protegida (HTTPS).',
            'Os documentos não têm endereço público. Só abrem para você e para quem é da equipe, depois de entrar com senha.',
            'O disco do servidor é criptografado, e há cópia de segurança todo dia.',
          ]}
        </Items>
        <p>
          Nenhum sistema é totalmente seguro. Se acontecer um vazamento que possa prejudicar você, avisamos você e a Autoridade Nacional de
          Proteção de Dados (ANPD).
        </p>
      </>
    ),
  },
  {
    id: 'seus-direitos',
    title: 'Seus direitos',
    body: (
      <>
        <p>
          Pela Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode confirmar se temos dados seus, ver, corrigir, levar e apagar
          esses dados, pedir para bloquear ou tornar anônimo o que não for necessário, saber com quem foram divididos, pedir a revisão de
          uma decisão, não dar uma autorização e retirar a que deu.
        </p>
        <Items>
          {[
            'Para ver e corrigir, entre na sua conta e abra "Seu cadastro". Se o cadastro foi recusado, escreva para nós, no endereço abaixo.',
            'Para parar de receber avisos de vaga, desligue na sua conta.',
            'Para apagar tudo, entre na sua conta e toque em "Excluir meu cadastro".',
            <>
              Para o resto, ou se você deixou o contato de um restaurante, escreva para <MailLink />. É o canal de quem cuida dos dados
              pessoais aqui. Respondemos em até 15 dias.
            </>,
          ]}
        </Items>
        <p>Você também pode reclamar à ANPD.</p>
      </>
    ),
  },
  {
    id: 'mudancas',
    title: 'Mudanças nesta política',
    body: (
      <p>
        A data da versão fica no começo da página. Se a mudança afetar o uso dos seus dados, avisamos antes de ela valer. Valem as leis do
        Brasil.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidade"
      intro={
        <>
          <p>Esta página diz quais dados o Freela Delivery guarda, para que servem, quem vê e como apagar.</p>
          <p>Quem responde pelos dados é a {COMPANY}.</p>
        </>
      }
      sections={SECTIONS}
    />
  );
}
