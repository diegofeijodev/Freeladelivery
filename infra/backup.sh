#!/usr/bin/env bash
# Cópia do banco e dos documentos. Roda todo dia pelo cron e antes de cada subida.
#   bash infra/backup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
KEEP_DAYS=14
bucket=$(sed -n 's/^BACKUP_BUCKET=//p' .env)
compose() { docker compose -f docker-compose.prod.yml "$@"; }

name=delivery-$(date -u +%Y%m%d-%H%M%S).dump
mkdir -p backups
compose exec -T postgres pg_dump -U delivery -d delivery -Fc </dev/null >"backups/$name.part"
# Arquivo cortado no meio não abre: confere antes de contar como cópia.
compose exec -T postgres pg_restore --list <"backups/$name.part" >/dev/null
mv "backups/$name.part" "backups/$name"
find backups -name 'delivery-*' -mtime +"$KEEP_DAYS" -delete
echo "$(date -u +%FT%TZ) banco: backups/$name ($(du -h "backups/$name" | cut -f1))"

if [ -z "$bucket" ]; then
  echo "AVISO: sem BACKUP_BUCKET. A cópia ficou só nesta máquina, e os documentos não foram copiados."
  exit 0
fi
aws s3 cp --only-show-errors "backups/$name" "s3://$bucket/banco/$name"

# Quem exclui a conta sai da cópia também (--delete). Se faltar arquivo no disco, para antes de apagar a única cópia boa.
rows=$(compose exec -T postgres psql -U delivery -d delivery -Atc 'SELECT count(*) FROM documents' </dev/null)
files=$(compose exec -T api sh -c 'find /data/documents -type f | wc -l' </dev/null)
[ "$files" -ge "$rows" ] || { echo "PAREI: o banco tem $rows documentos e o disco, $files. A cópia dos documentos não foi mexida."; exit 1; }
volume=$(docker volume inspect -f '{{.Mountpoint}}' "$(compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["volumes"]["documents"]["name"])')")
sudo aws s3 sync --only-show-errors --delete "$volume" "s3://$bucket/documentos"

limit=$(date -u -d "$KEEP_DAYS days ago" +%Y%m%d)
aws s3 ls "s3://$bucket/banco/" | awk '{print $4}' | while read -r old; do
  day=$(sed -n 's/^delivery-\([0-9]\{8\}\)-.*/\1/p' <<<"$old")
  if [ -n "$day" ] && [ "$day" -lt "$limit" ]; then aws s3 rm --only-show-errors "s3://$bucket/banco/$old"; fi
done
echo "$(date -u +%FT%TZ) fora da máquina: banco e $files documentos"
