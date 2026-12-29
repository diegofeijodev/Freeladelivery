#!/usr/bin/env bash
# Sobe a API: gera a imagem AQUI, manda pronta para o servidor, copia o banco, troca e espera responder. Se não responder, volta sozinho.
#   HOST=ubuntu@endereco bash infra/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${HOST:?diga o servidor: HOST=ubuntu@endereco bash infra/deploy.sh}"
APP=/opt/freela-delivery
[ -z "$(git status --porcelain -- api infra docker-compose.prod.yml)" ] || { echo "Há mudança sem commit em api/, infra/ ou docker-compose.prod.yml."; exit 1; }
tag=$(git rev-parse --short HEAD)

docker build --platform "${PLATFORM:-linux/amd64}" -t "freela-delivery-api:$tag" api
docker save "freela-delivery-api:$tag" | gzip -1 | ssh "$HOST" 'gunzip | docker load'
git archive HEAD infra docker-compose.prod.yml | ssh "$HOST" "tar x -C $APP"

ssh "$HOST" "APP=$APP TAG=$tag bash -s" <<'REMOTE'
set -euo pipefail
cd "$APP"
[ -f .env ] || { echo "Falta $APP/.env (modelo em infra/prod.env.example)."; exit 1; }
# A versão no ar fica no .env: assim `docker compose` na mão, no servidor, usa a imagem certa.
old=$(sed -n 's/^IMAGE_TAG=//p' .env)
up() { IMAGE_TAG=$1 docker compose -f docker-compose.prod.yml up -d --wait --wait-timeout 120 </dev/null; }
[ -z "$old" ] || bash infra/backup.sh </dev/null
if up "$TAG"; then
  { grep -v '^IMAGE_TAG=' .env; echo "IMAGE_TAG=$TAG"; } >.env.new && chmod 600 .env.new && mv .env.new .env
  echo "No ar: $TAG"
  # O Caddy só lê o Caddyfile novo quando recomeça. Confere antes: com erro no arquivo, ele não voltaria.
  docker compose -f docker-compose.prod.yml run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1 ||
    { echo "Caddyfile com erro. A API subiu, e o Caddy segue com o arquivo anterior."; exit 1; }
  docker compose -f docker-compose.prod.yml restart caddy </dev/null
else
  docker compose -f docker-compose.prod.yml logs --tail 40 api </dev/null
  [ -n "$old" ] || { echo "Não subiu, e não há versão anterior."; exit 1; }
  echo "Não subiu. Voltando para $old."
  echo "Se a versão $TAG mudou o banco, a antiga pode abrir e dar erro 500. Confira e, se for o caso, volte a cópia de agora com infra/restore.sh."
  up "$old"
  exit 1
fi
# Ficam a versão atual e a anterior.
docker images freela-delivery-api --format '{{.Tag}}' | grep -vxE "$TAG|${old:-$TAG}" | xargs -r -I{} docker rmi "freela-delivery-api:{}" || true
REMOTE
