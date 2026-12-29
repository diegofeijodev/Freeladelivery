import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPANY, Items, LegalPage, MailLink, type LegalSection } from '@/features/legal/legal-page';

export const metadata: Metadata = { title: 'Termos de uso', description: 'As regras para usar o Freela Delivery.' };

const PrivacyLink = () => (
  <Link href="/privacidade" className="font-semibold underline underline-offset-4">
    política de privacidade
  </Link>
);

/**
 * Segue os Termos de Uso do Freela (versão 11/2026), só com o que vale aqui. As regras de turno, pagamento, cancelamento,
 * avaliação e seguro entram, com aceite novo, antes do primeiro turno.
 */
const SECTIONS: LegalSection[] = [
  {
    id: 'o-que-e',
    title: 'O que é o Freela Delivery',
    body: (
      <>
        <p>
          O Freela Delivery aproxima restaurantes de quem trabalha com entrega e no atendimento. Nesta fase, recebemos e conferimos
          cadastros. Ainda não há vaga nem pagamento pelo site.
        </p>
        <p>Criar a conta é de graça. Ela não garante trabalho, data para começar nem valor de ganho, mesmo com o cadastro aprovado.</p>
        <p>
          Os valores mostrados no site são os planejados para os turnos e podem mudar antes de eles começarem. As regras de turno, pagamento
          e cancelamento serão publicadas antes do primeiro turno, e você decide se aceita.
        </p>
      </>
    ),
  },
  {
    id: 'aceite',
    title: 'Como você aceita',
    body: (
      <>
        <p>
          Você aceita quando marca a caixa dos termos e da política de privacidade e toca em &quot;Criar conta&quot;. Se não concordar com
          alguma parte, não crie a conta.
        </p>
        <p>
          Guardamos a versão que você aceitou, a data, a hora e o endereço de internet (IP). O aceite pela internet vale como a sua
          assinatura.
        </p>
        <p>Receber avisos de vaga pelo WhatsApp é outra escolha. Você liga e desliga quando quiser.</p>
      </>
    ),
  },
  {
    id: 'quem-pode',
    title: 'Quem pode criar conta',
    body: (
      <>
        <Items>
          {[
            'Pessoas com 18 anos ou mais, que respondem pelos próprios atos.',
            'Cada pessoa tem uma conta só, com o próprio nome, CPF e WhatsApp.',
            'Quem teve a conta encerrada por fraude não pode abrir outra.',
          ]}
        </Items>
        <p>Algumas funções têm exigências próprias, previstas em lei. Elas aparecem no cadastro completo, para quem escolhe a função.</p>
      </>
    ),
  },
  {
    id: 'cadastro-completo',
    title: 'Conta e cadastro completo',
    body: (
      <>
        <p>
          Com a conta criada, você já entra. Para ver vaga, precisa completar o cadastro, enviar os documentos e ser aprovado pela equipe.
        </p>
        <p>Você completa se quiser e quando quiser. Cada etapa que você salva fica guardada.</p>
      </>
    ),
  },
  {
    id: 'sua-parte',
    title: 'A sua parte',
    body: (
      <Items>
        {[
          'Informe dados verdadeiros e mantenha tudo atualizado, principalmente o WhatsApp e os documentos.',
          'Envie documentos verdadeiros e sem alteração. Os documentos pessoais precisam ser seus.',
          'Use uma chave Pix que esteja no seu nome.',
          'Avise o seu contato de emergência de que você passou o nome e o telefone dele.',
        ]}
      </Items>
    ),
  },
  {
    id: 'seguranca',
    title: 'Segurança da conta',
    body: (
      <Items>
        {[
          'A conta é pessoal. Não empreste, não venda e não passe para outra pessoa.',
          'Não conte a sua senha a ninguém. A equipe nunca pede a sua senha.',
          'Depois de 5 senhas erradas, a entrada trava por 15 minutos.',
          'Se achar que alguém entrou na sua conta, avise a equipe e peça um link para criar uma senha nova. Quando você cria a senha, quem estava na conta sai.',
        ]}
      </Items>
    ),
  },
  {
    id: 'conferencia',
    title: 'Como a equipe confere',
    body: (
      <>
        <p>
          Uma pessoa da equipe olha cada documento. O resultado aparece na sua conta: aprovado, precisa corrigir ou recusado. Quando falta
          corrigir ou o cadastro é recusado, o motivo vai junto.
        </p>
        <p>
          Aprovado quer dizer que os documentos foram conferidos. Se você mudar um dado importante depois disso, como o CPF, o cadastro
          volta para conferência.
        </p>
      </>
    ),
  },
  {
    id: 'recusa',
    title: 'Recusa e revisão',
    body: (
      <>
        <p>Podemos recusar o cadastro, retirar a aprovação ou encerrar a conta quando houver:</p>
        <Items>
          {[
            'dado falso, documento alterado ou documento pessoal de outra pessoa;',
            'conta repetida, emprestada ou vendida;',
            'exigência da lei que a função pede e a pessoa não cumpre;',
            'fraude, ameaça, violência, assédio ou discriminação contra qualquer pessoa.',
          ]}
        </Items>
        <p>Se você discordar, fale com a equipe e diga por quê. Uma pessoa confere de novo e responde.</p>
      </>
    ),
  },
  {
    id: 'o-que-nao-pode',
    title: 'O que não pode',
    body: (
      <Items>
        {[
          'Enganar, ofender, ameaçar ou discriminar alguém pelo Freela Delivery.',
          'Entrar na conta de outra pessoa ou tentar ver dados que não são seus.',
          'Usar robô para criar contas ou copiar dados, ou tentar quebrar a segurança do site.',
        ]}
      </Items>
    ),
  },
  {
    id: 'relacao',
    title: 'A relação entre você e o Freela Delivery',
    body: (
      <>
        <p>
          Criar a conta e ter o cadastro aprovado não formam contrato de trabalho nem sociedade. Você não tem horário nem quantidade mínima
          a cumprir, pode trabalhar para quem quiser e decide se quer ou não cada vaga.
        </p>
        <p>
          O papel do restaurante, o do Freela Delivery e o seu em cada turno estarão nas regras publicadas antes do primeiro turno. Nada
          nestes termos tira um direito que a lei garante a você.
        </p>
      </>
    ),
  },
  {
    id: 'restaurantes',
    title: 'Restaurantes',
    body: (
      <p>
        O formulário para restaurantes é um pedido de contato, feito por quem pode falar em nome do restaurante. Ele não é contrato, não
        reserva entregadores e não gera cobrança.
      </p>
    ),
  },
  {
    id: 'mensagens',
    title: 'Como falamos com você',
    body: (
      <p>
        Falamos pelo WhatsApp, pelo e-mail e pela sua conta. Mensagem sobre o cadastro faz parte do serviço. Aviso de vaga vai só para quem
        pediu.
      </p>
    ),
  },
  {
    id: 'marca',
    title: 'Marca, site e seus arquivos',
    body: (
      <>
        <p>O nome, a marca, os textos e o sistema são do Freela Delivery. Não copie nem use sem a nossa autorização por escrito.</p>
        <p>
          Os arquivos que você envia continuam seus. Usamos só para o que está na <PrivacyLink />, e nunca em propaganda.
        </p>
      </>
    ),
  },
  {
    id: 'fora-do-ar',
    title: 'Quando o site sai do ar',
    body: (
      <p>
        O site pode parar para manutenção ou por falha de internet, de energia ou de uma empresa que usamos. Se acontecer, trabalhamos para
        voltar logo. Isso não diminui a responsabilidade que a lei nos dá.
      </p>
    ),
  },
  {
    id: 'sair',
    title: 'Como sair',
    body: (
      <p>
        Você pode excluir o cadastro quando quiser, pela sua conta. O que acontece com os seus dados está na <PrivacyLink />.
      </p>
    ),
  },
  {
    id: 'mudancas',
    title: 'Mudanças nestes termos',
    body: (
      <p>
        A data da versão fica no começo da página. Quando os termos mudarem de forma importante, pedimos um aceite novo. Quem não concordar
        pode excluir o cadastro.
      </p>
    ),
  },
  {
    id: 'lei',
    title: 'Lei e contato',
    body: (
      <>
        <p>
          Valem as leis do Brasil. Se houver processo, ele corre em Jundiaí, SP, ou na cidade onde você mora, quando a lei der a você esse
          direito.
        </p>
        <p>Se uma parte destes termos perder a validade, o resto continua valendo.</p>
        <p>
          Dúvidas e reclamações: <MailLink />.
        </p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Termos de uso"
      intro={
        <>
          <p>
            Estas são as regras para usar o Freela Delivery. Ao criar a conta, você aceita este texto e a <PrivacyLink />.
          </p>
          <p>O Freela Delivery é da {COMPANY}.</p>
        </>
      }
      sections={SECTIONS}
    />
  );
}
