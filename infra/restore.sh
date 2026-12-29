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

# Quem pediu para sair depois da cópia volta com ela. Guarda os ids para avisar no fim.
sql() { compose exec -T postgres psql -U delivery -d delivery -Atc "$1" </dev/null; }
gone=$(sql "SELECT string_agg(DISTINCT subject_id::text, ',') FROM audit_events WHERE action IN ('account_deleted', 'restaurant_deleted')") ||
  { gone=; echo "AVISO: não consegui ler quem já tinha saído. Depois, confira na cópia antes-da-volta e apague de novo."; }
# Se parar no meio, a API volta a ligar com o banco que estiver lá.
trap 'echo "Parou no meio. Ligando a API de novo."; compose up -d --wait --wait-timeout 120' EXIT
compose stop api
# O que está no ar agora fica guardado ao lado, para o caso de a cópia ser a errada.
compose exec -T postgres pg_dump -U delivery -d delivery -Fc </dev/null >"backups/delivery-$(date -u +%Y%m%d-%H%M%S)-antes-da-volta.dump" || [ "${SEM_COPIA:-}" = sim ] ||
  { echo "Não consegui guardar o banco de agora. Para voltar a cópia mesmo assim, rode com SEM_COPIA=sim."; exit 1; }
# Esvazia e volta em uma transação só. O --clean do pg_restore não serve: ele para no que o banco ganhou depois da cópia.
compose exec -T postgres sh -c 'umask 077 && export PGOPTIONS="-c client_min_messages=warning" && pg_restore --no-owner -f /tmp/volta.sql && psql -qX -1 -v ON_ERROR_STOP=1 -U delivery -d delivery \
  -c "DROP SCHEMA public CASCADE" -c "CREATE SCHEMA public" -f /tmp/volta.sql >/dev/null; r=$?; rm -f /tmp/volta.sql; exit $r' <"$dump" ||
  { echo "A volta falhou, e o banco ficou como estava."; exit 1; }
if [ -n "$bucket" ]; then
  volume=$(docker volume inspect -f '{{.Mountpoint}}' "$(compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["volumes"]["documents"]["name"])')")
  # Só traz o que falta. A API roda com o usuário 1000, e o que o sudo cria seria do root.
  sudo aws s3 sync --only-show-errors "s3://$bucket/documentos" "$volume" || echo "AVISO: os documentos não vieram todos do bucket. Rode o aws s3 sync de novo."
  sudo chown -R 1000:1000 "$volume"
fi
trap - EXIT
compose up -d --wait --wait-timeout 120
rows=$(compose exec -T postgres psql -U delivery -d delivery -Atc 'SELECT storage_key FROM documents' </dev/null)
missing=0
while read -r key; do
  [ -z "$key" ] || compose exec -T api test -f "/data/documents/$key" </dev/null || { echo "Falta o arquivo $key"; missing=$((missing + 1)); }
done <<<"$rows"
back=$(sql "SELECT 'delete-professional.js ' || id FROM users WHERE id = ANY('{$gone}') UNION ALL SELECT 'delete-restaurant.js ' || id FROM restaurant_interests WHERE id = ANY('{$gone}')")
[ -z "$back" ] || printf 'APAGUE DE NOVO, já tinham saído (compose exec api node dist/scripts/COMANDO --staff E-MAIL):\n%s\n' "$back"
echo "A cópia está no ar. Documentos no banco sem arquivo: $missing."
