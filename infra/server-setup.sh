#!/usr/bin/env bash
# Prepara um Ubuntu 24.04 novo: Docker, AWS CLI, correções automáticas, memória de troca e a cópia diária. Pode rodar de novo.
#   sudo bash infra/server-setup.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Rode com sudo."; exit 1; }
APP=/opt/freela-delivery
OWNER=${SUDO_USER:-ubuntu}

apt-get update -q
apt-get install -yq ca-certificates curl unzip unattended-upgrades docker.io docker-compose-v2
systemctl enable --now docker
usermod -aG docker "$OWNER"
if ! command -v aws >/dev/null; then
  tmp=$(mktemp -d)
  curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip" -o "$tmp/aws.zip"
  unzip -q "$tmp/aws.zip" -d "$tmp" && "$tmp/aws/install" --update && rm -rf "$tmp"
fi
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi
install -d -o "$OWNER" -g "$OWNER" -m 750 "$APP" "$APP/backups"
# 6h17 em UTC são 3h17 em Brasília.
echo "17 6 * * * $OWNER cd $APP && bash infra/backup.sh >>$APP/backups/backup.log 2>&1" >/etc/cron.d/freela-delivery-backup
echo "Pronto. Saia e entre de novo no SSH para usar o Docker sem sudo."
