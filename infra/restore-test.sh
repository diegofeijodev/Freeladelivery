#!/usr/bin/env bash
# Prova que a cópia volta: abre em um Postgres à parte, conta as linhas e joga fora. Não toca no banco de produção.
#   bash infra/restore-test.sh backups/delivery-AAAAMMDD-HHMMSS.dump
set -euo pipefail
dump=${1:?diga o arquivo da cópia}
[ -s "$dump" ] || { echo "Cópia vazia ou inexistente: $dump"; exit 1; }
name=delivery-restore-test-$$
# O -v leva junto o volume: sem ele, ficaria no disco uma cópia esquecida do banco, com dado de quem já excluiu a conta.
trap 'docker rm -fv "$name" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$name" --network none -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_USER=delivery postgres:16-alpine >/dev/null
# O Postgres sobe, prepara o banco e reinicia. Só a segunda subida aceita conexão por TCP.
for _ in $(seq 60); do docker exec "$name" pg_isready -qh 127.0.0.1 -U delivery && break; sleep 0.5; done
docker exec -i "$name" pg_restore -U delivery -d delivery --exit-on-error --no-owner <"$dump"
docker exec "$name" psql -U delivery -d delivery -c \
  "SELECT (SELECT count(*) FROM users) AS contas, (SELECT count(*) FROM professionals) AS cadastros, (SELECT count(*) FROM documents) AS documentos, (SELECT count(*) FROM cities) AS cidades"
echo "A cópia voltou inteira."
