import type { Metadata } from 'next';
import { COMPANY, Items, LegalPage, MailLink, type LegalSection } from '@/features/legal/legal-page';

export const metadata: Metadata = {
  title: 'Política de privacidade',
  description: 'Quais dados o Freela Delivery guarda, para que servem, quem vê e como apagar.',
};

/** Cada frase descreve o que o sistema faz hoje. Mudou o sistema, muda aqui e nas versões de `lib/site.ts` e da API. */
const SECTIONS: LegalSection[] = [
  {
    id: 'dados-do-cadastro',
    title: 'O que guardamos de quem se cadastra',
    body: (
      <>
        <Items>
          {[
            'Conta: nome, CPF, WhatsApp, e-mail, CEP, cidade em que quer trabalhar e senha. A senha fica embaralhada, e ninguém da equipe consegue ler.',
            'Funções que você marcou e por qual divulgação chegou, quando o endereço do anúncio diz.',
            'Dados pessoais: data de nascimento e endereço.',
            'CNH: número, categoria, validade, data em que tirou a categoria A, observação de atividade remunerada (EAR) e situação do curso de motofrete.',
            'Moto: modelo, ano, placa, tipo de placa, se é sua, alugada ou emprestada e se o dono autorizou o uso para entregas.',
            'Horários em que você pode trabalhar e até que distância entrega.',
            'Chave Pix.',
            'Contato de emergência: nome e telefone. Avise essa pessoa de que você passou o contato dela.',
            'Fotos e arquivos: rosto, CNH, documento da moto e comprovante do curso.',
            'O que a equipe escreveu ao conferir, como o que falta corrigir.',
            'Aceites: qual texto você aceitou, a data, a hora e o endereço de internet (IP).',
          ]}
        </Items>
        <p>Quem não vai trabalhar de moto não precisa enviar CNH nem dados de moto.</p>
      </>
    ),
  },
  {
    id: 'dados-do-restaurante',
    title: 'O que guardamos de restaurantes',
    body: (
      <p>
        Nome do restaurante, CNPJ, nome de quem fala por ele, telefone, e-mail, cidade e o que o restaurante precisa. Usamos para entrar em
        contato sobre o Freela Delivery.
      </p>
    ),
  },
  {
    id: 'para-que',
    title: 'Para que usamos',
    body: (
      <>
        <Items>
          {[
            'Conferir se você pode trabalhar com entrega e se os documentos são seus.',
            'Falar com você sobre o cadastro.',
            'Chamar para vagas na sua cidade, quando elas abrirem. Você liga e desliga os avisos de vaga no WhatsApp quando quiser.',
            'Pagar pelo Pix, quando houver trabalho.',
            'Falar com o contato de emergência, só em caso de emergência.',
            'Proteger a conta, por exemplo travando a entrada depois de várias senhas erradas.',
          ]}
        </Items>
        <p>Não vendemos seus dados e não usamos para anúncio.</p>
      </>
    ),
  },
  {
    id: 'foto-do-rosto',
    title: 'Foto do rosto',
    body: (
      <p>
        Uma pessoa da equipe compara a foto com a da CNH. Não usamos reconhecimento facial, e a decisão sobre o cadastro é sempre de uma
        pessoa.
      </p>
    ),
  },
  {
    id: 'quem-ve',
    title: 'Quem vê',
    body: (
      <>
        <p>Só a equipe do Freela Delivery abre os seus documentos, e cada abertura fica registrada com nome, data e hora.</p>
        <p>Também passam por outras empresas:</p>
        <Items>
          {[
            'O CEP que você digita vai para um serviço público de busca de endereço. Só o CEP, sem o seu nome.',
            'As conversas com a equipe acontecem no WhatsApp e no e-mail, que têm as próprias políticas.',
            'As empresas que hospedam o site e o banco de dados guardam as informações para nós.',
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
      </>
    ),
  },
  {
    id: 'seus-direitos',
    title: 'Seus direitos',
    body: (
      <>
        <p>
          Pela Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode ver, corrigir e apagar seus dados, saber com quem foram divididos
          e retirar uma autorização que deu.
        </p>
        <Items>
          {[
            'Para ver e corrigir, entre na sua conta e abra "Seu cadastro".',
            'Para apagar tudo, entre na sua conta e toque em "Excluir meu cadastro".',
            <>
              Para o resto, ou se você deixou o contato de um restaurante, escreva para <MailLink />.
            </>,
          ]}
        </Items>
        <p>Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
      </>
    ),
  },
  {
    id: 'mudancas',
    title: 'Mudanças nesta política',
    body: <p>A data da versão fica no começo da página. Se a mudança afetar o uso dos seus dados, avisamos antes de ela valer.</p>,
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
