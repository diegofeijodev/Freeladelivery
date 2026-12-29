#!/usr/bin/env bash
# Publica o site na Vercel a partir do commit atual. Só depois da API no ar: o endereço dela entra no código na hora do build.
#   API=https://api.exemplo.com.br SITE=https://www.exemplo.com.br TEAM=nome-do-time bash infra/deploy-web.sh
# Antes, uma vez só: cd web && npx vercel link --scope "$TEAM" --project freela-delivery
set -euo pipefail
cd "$(dirname "$0")/.."
: "${API:?diga o endereço da API}" "${SITE:?diga o endereço do site}" "${TEAM:?diga o time da Vercel}"
[ -f web/.vercel/project.json ] || { echo "Falta ligar a pasta web/ ao projeto da Vercel (veja o começo deste arquivo)."; exit 1; }
[ -z "$(git status --porcelain -- web)" ] || { echo "Há mudança sem commit em web/."; exit 1; }
curl -fsS -m 10 "$API/health" >/dev/null || { echo "A API $API não responde. Suba a API antes."; exit 1; }

# Cópia sem Git: a Vercel não confere quem fez o commit, e o .env.local daqui não vai junto.
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
git archive HEAD web | tar x -C "$tmp"
cp -r web/.vercel "$tmp/web/"
cd "$tmp/web"
npx --yes vercel deploy --prod --yes --scope "$TEAM" \
  --build-env NEXT_PUBLIC_API_URL="$API" --build-env NEXT_PUBLIC_SITE_URL="$SITE" \
  --build-env NEXT_PUBLIC_SUPPORT_WHATSAPP="${SUPPORT_WHATSAPP:-}" "$@"
