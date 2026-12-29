import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPANY, Items, LegalPage, MailLink, type LegalSection } from '@/features/legal/legal-page';

export const metadata: Metadata = { title: 'Termos de uso', description: 'As regras do cadastro no Freela Delivery.' };

/** Só o cadastro. As regras de turno, pagamento e cancelamento entram, com aceite novo, antes do primeiro turno. */
const SECTIONS: LegalSection[] = [
  {
    id: 'o-que-e',
    title: 'O que é o cadastro',
    body: (
      <>
        <p>
          O Freela Delivery aproxima restaurantes de quem trabalha com entrega e no atendimento. Nesta fase, recebemos e conferimos
          cadastros.
        </p>
        <p>Cadastrar é de graça. O cadastro, mesmo aprovado, não garante trabalho, data para começar nem valor de ganho.</p>
        <p>
          Os valores mostrados no site são os planejados para os turnos e podem mudar antes de eles começarem. As regras de turno, pagamento
          e cancelamento serão publicadas antes do primeiro turno, e você decide se aceita.
        </p>
      </>
    ),
  },
  {
    id: 'quem-pode',
    title: 'Quem pode se cadastrar',
    body: (
      <Items>
        {[
          'Pessoas com 18 anos ou mais. Para trabalhar de moto, a idade mínima é 21 anos.',
          'Cada pessoa tem uma conta só, no próprio nome e com o próprio WhatsApp.',
          'Para trabalhar de moto, a equipe confere a CNH, o documento da moto e as exigências da lei para motofrete.',
        ]}
      </Items>
    ),
  },
  {
    id: 'sua-parte',
    title: 'A sua parte',
    body: (
      <Items>
        {[
          'Informe dados verdadeiros e envie documentos seus.',
          'Mantenha o cadastro atualizado, principalmente WhatsApp, CNH e moto.',
          'Não passe a sua senha nem empreste a sua conta. A equipe nunca pede a sua senha.',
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
          Uma pessoa da equipe olha cada documento. O resultado aparece na sua conta: aprovado, precisa corrigir ou recusado, sempre com o
          motivo.
        </p>
        <p>Se você mudar um dado importante depois de aprovado, como CPF ou CNH, o cadastro volta para conferência.</p>
        <p>
          Podemos recusar ou retirar a aprovação de um cadastro com documento de outra pessoa, dado falso ou conta repetida. Se você
          discordar, fale com a equipe e outra conferência é feita.
        </p>
      </>
    ),
  },
  {
    id: 'restaurantes',
    title: 'Restaurantes',
    body: <p>O formulário para restaurantes é um pedido de contato. Ele não é contrato, não reserva entregadores e não gera cobrança.</p>,
  },
  {
    id: 'sair',
    title: 'Como sair',
    body: (
      <p>
        Você pode excluir o cadastro quando quiser, pela sua conta. O que acontece com os seus dados está na{' '}
        <Link href="/privacidade" className="font-semibold underline underline-offset-4">
          política de privacidade
        </Link>
        .
      </p>
    ),
  },
  {
    id: 'mudancas',
    title: 'Mudanças nestes termos',
    body: <p>A data da versão fica no começo da página. Quando os termos mudarem de forma importante, pedimos um aceite novo.</p>,
  },
  {
    id: 'contato',
    title: 'Contato e lei',
    body: (
      <>
        <p>
          Dúvidas e reclamações: <MailLink />.
        </p>
        <p>Valem as leis do Brasil.</p>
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
          <p>Estas são as regras do cadastro no Freela Delivery. Ao criar a conta, você aceita este texto.</p>
          <p>O Freela Delivery é da {COMPANY}.</p>
        </>
      }
      sections={SECTIONS}
    />
  );
}
