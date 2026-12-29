#!/usr/bin/env bash
# Volta uma cópia no lugar do que está no ar. Apaga o que entrou depois dela. No servidor, depois do restore-test.sh:
#   bash infra/restore.sh backups/delivery-AAAAMMDD-HHMMSS.dump
# Cópia que só existe no bucket: aws s3 cp s3://BUCKET/banco/ARQUIVO backups/
set -euo pipefail
dump=$(realpath "${1:?diga o arquivo da cópia}")
cd "$(dirname "$0")/.."
compose() { docker compose -f docker-compose.prod.yml "$@"; }
bucket=$(sed -n 's/^BACKUP_BUCKET=//p' .env)
compose exec -T postgres pg_restore --list <"$dump" >/dev/null || { echo "A cópia não abre: $dump"; exit 1; }
[ "${CONFIRMO:-}" = sim ] || { echo "Isto troca o banco no ar pela cópia $dump. Se é isso mesmo, rode de novo com CONFIRMO=sim na frente."; exit 1; }

compose stop api
# O que está no ar agora fica guardado ao lado, para o caso de a cópia ser a errada.
compose exec -T postgres pg_dump -U delivery -d delivery -Fc </dev/null >"backups/delivery-$(date -u +%Y%m%d-%H%M%S)-antes-da-volta.dump"
compose exec -T postgres pg_restore -U delivery -d delivery --clean --if-exists --no-owner --single-transaction --exit-on-error <"$dump"
if [ -n "$bucket" ]; then
  volume=$(docker volume inspect -f '{{.Mountpoint}}' "$(compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["volumes"]["documents"]["name"])')")
  # Só traz o que falta. A API roda com o usuário 1000, e o que o sudo cria seria do root.
  sudo aws s3 sync --only-show-errors "s3://$bucket/documentos" "$volume"
  sudo chown -R 1000:1000 "$volume"
fi
compose up -d --wait --wait-timeout 120
rows=$(compose exec -T postgres psql -U delivery -d delivery -Atc 'SELECT storage_key FROM documents' </dev/null)
missing=0
while read -r key; do
  [ -z "$key" ] || compose exec -T api test -f "/data/documents/$key" </dev/null || { echo "Falta o arquivo $key"; missing=$((missing + 1)); }
done <<<"$rows"
echo "A cópia está no ar. Documentos no banco sem arquivo: $missing."
