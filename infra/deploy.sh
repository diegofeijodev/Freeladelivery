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
up() { IMAGE_TAG=$1 docker compose -f docker-compose.prod.yml up -d --wait --wait-timeout 120 </dev/null; }
old=$(cat .image-tag 2>/dev/null || true)
[ -z "$old" ] || bash infra/backup.sh </dev/null
if up "$TAG"; then
  echo "$TAG" >.image-tag
  echo "No ar: $TAG"
else
  docker compose -f docker-compose.prod.yml logs --tail 40 api </dev/null
  [ -n "$old" ] || { echo "Não subiu, e não há versão anterior."; exit 1; }
  echo "Não subiu. Voltando para $old."
  up "$old"
  exit 1
fi
# Ficam a versão atual e a anterior.
docker images freela-delivery-api --format '{{.Tag}}' | grep -vxE "$TAG|${old:-$TAG}" | xargs -r -I{} docker rmi "freela-delivery-api:{}" || true
REMOTE
