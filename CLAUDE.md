# CLAUDE.md

Guia para o Claude Code neste projeto. O `README.md` diz como rodar e testar. Aqui ficam as regras que não aparecem no código.

## Antes de mexer

- O contrato é `docs/contrato-api.md`. Rota, campo ou código novo começa nele, depois vai para a API e para o site.
- Frase de tela é `docs/design/textos.md`. A mesma frase não pode existir em duas versões.
- Regra de produto é `docs/regras-de-negocio.md` (RN-000). Escolha que custa voltar atrás vira arquivo em `docs/adr/`.
- `[JURÍDICO]` nos documentos marca o que espera advogado. Não decida por ele.
- `docs/` não vai para o GitHub enquanto o repositório for público (está em `.git/info/exclude`). Não force o envio.

## Comandos

`api/` usa **npm** e `web/` usa **yarn**. Trocar cria um segundo arquivo de travas.

```bash
cd api && npm run typecheck && npm run lint && npm test && npm run test:e2e
cd web && yarn typecheck && yarn lint && yarn test && yarn build
cd web && STAFF_LOGIN=... STAFF_PASSWORD=... yarn e2e      # API, site e banco no ar
```

`yarn build` e `yarn dev` usam a mesma pasta `.next`. Pare um antes do outro. A máquina de desenvolvimento tem pouca memória: um processo pesado por vez.

## API

- `domain/` é regra pura: sem NestJS, sem Prisma, com teste. Recebe a data de hoje, não pergunta ao relógio.
- Só o módulo dono escreve na tabela dele (lista em `docs/arquitetura.md`, item 3).
- Toda rota exige login. `@Public` e `@StaffOnly` são as exceções, e um teste compara a lista com o contrato.
- Erro de regra é `AppError(status, 'CODIGO', 'frase para a pessoa', { campo: 'frase' })`.
- Toda decisão da equipe manda a `version` da ficha. Não tire isso: é o que impede aprovar um cadastro que mudou.
- Dado pessoal não entra em log, nem no `data` do histórico: ele fica depois que a conta é excluída.
- Arquivo enviado nunca ganha endereço público.
- Dinheiro em centavos inteiros. Datas de calendário como texto `AAAA-MM-DD`. "Hoje" é o dia em Brasília.
- Mudou o texto de termos, privacidade ou avisos: troque a data em `api/src/domain/legal.ts` **e** em `web/src/lib/site.ts`.

## Site

- `lib/api.ts` é a única porta para a API, e toda resposta passa por Zod.
- Formulário é `useApiForm` (`ui/form.tsx`): ele põe o erro da API no campo certo e leva o foco até lá.
- Ícone só por `ui/icons.ts`. Importar direto do pacote pesa no site.
- O que falta, a próxima etapa e a permissão vêm da API. Tela não recalcula regra.
- Tudo cabe em 360 px, com alvo de toque de 44 px ou mais.

## Cara do site

Está em `docs/design/sistema-visual.md`, com os motivos. O resumo do que **não** fazer, porque é o que dava cara de feito por IA ao protótipo:

- Nada de degradê, brilho, vidro, sombra em todo cartão, emoji, selo em cima de título nem palavra colorida no meio da frase.
- Sem caixa alta, sem travessão, sem "A · B · C", sem exclamação, sem seta em botão.
- Sem foto de banco de imagem. A única exceção é a da capa, que o Denner mandou: não é de motoboy de verdade, por isso leva "Imagem ilustrativa". Trocar quando houver foto real, e aí tirar o aviso.
- Botão não fica apagado: a pessoa toca e lê o que falta.
- Número na tela diz o que é, a conta e de onde veio.
- Botão principal é preto com texto amarelo. Sobre a faixa preta, tem só borda e texto amarelos (`onInk`).
- CNH, EAR e curso só aparecem na etapa "CNH e moto" (RN-014). A conta pede o CEP, e "Seus dados" pede o endereço completo (RN-013, ADR 0014).
- Amarelo é da marca. Situação tem cor própria, sempre com ícone e palavra.

## O que não existe ainda

Turno, vaga, corrida, pagamento, conta de restaurante, envio de e-mail e de WhatsApp. O desenho está em `docs/operacao-futura.md` e a ordem em `docs/roadmap.md`. O sistema só abre o WhatsApp com o texto pronto.
