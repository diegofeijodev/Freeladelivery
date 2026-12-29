# Freela Delivery

Cadastro de motoboy por turno para restaurantes, com painel da equipe para conferir e aprovar. A operação de turnos (vaga, corrida, pagamento) está desenhada em `docs/operacao-futura.md` e ainda não existe.

| Pasta | O que é | Porta |
|---|---|---|
| `api/` | NestJS 11, Prisma, PostgreSQL. Usa **npm** | 3017 |
| `web/` | Next.js 15, React 19, Tailwind 4. Usa **yarn** | 3027 |
| `docs/` | Contrato, tabelas, regras, arquitetura, desenho das telas, pesquisa e decisões. Por enquanto fica fora do GitHub | |

O Postgres roda em Docker, na porta 5441.

## Rodar na sua máquina

Precisa de Node 20, yarn 1.22 e Docker.

```bash
docker compose up -d postgres

cd api
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run seed                                  # municípios do IBGE e os valores do turno
npm run admin:create -- --email voce@exemplo.com.br --name "Seu Nome"   # mostra a senha uma vez só
npm run start:dev

# em outro terminal
cd web
cp .env.example .env.local
yarn install
yarn dev
```

O site abre em http://localhost:3027. A equipe entra pela mesma tela de login e cai em `/equipe`.

## Testar

```bash
cd api && npm test && npm run test:e2e        # o segundo usa um banco separado, no mesmo Postgres
cd web && yarn typecheck && yarn lint && yarn test

# Navegador de verdade, com API, site e banco no ar:
cd web && STAFF_LOGIN=voce@exemplo.com.br STAFF_PASSWORD=... yarn e2e
SHOTS=/tmp/fotos yarn e2e                     # guarda uma foto de cada tela
```

Os roteiros do navegador criam contas "Teste Automático" e publicam dois valores no banco. Use só no banco local.

## Antes de publicar

Lista completa em `docs/roadmap.md`, fase 2. O que mais importa:

- `NEXT_PUBLIC_*` entra no site na hora do `build`. Sem `NEXT_PUBLIC_SUPPORT_WHATSAPP`, os botões de ajuda abrem e-mail no lugar do WhatsApp.
- `COOKIE_DOMAIN` e `TRUSTED_PROXIES` da API precisam combinar com a hospedagem.
- A pasta `STORAGE_DIR` tem CNH e foto de gente. Fora de qualquer pasta pública e dentro da cópia de segurança.
- Termos e privacidade (`web/src/app/termos` e `privacidade`) precisam da revisão final.

## Por onde começar a ler

1. `docs/superpowers/specs/2026-12-28-freela-delivery-design.md`: o que foi pedido e decidido.
2. `docs/arquitetura.md`: como as partes se encaixam.
3. `docs/contrato-api.md` e `docs/regras-de-negocio.md`: o que o sistema faz, regra por regra.
4. `docs/design/sistema-visual.md`: por que o site tem esta cara e o que não fazer.
5. `docs/adr/`: por que cada escolha foi feita.
