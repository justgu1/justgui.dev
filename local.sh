#!/usr/bin/env bash
# Ambiente local em http://justgui.test
#   ./local.sh          desenvolvimento
#   ./local.sh imagem   a mesma imagem que vai para produção
#   ./local.sh logs     acompanha os logs
#   ./local.sh parar    derruba (os dados ficam)
set -euo pipefail
cd "$(dirname "$0")"

modo="${1:-dev}"
case "$modo" in
  dev) arquivos=() ;;
  imagem) arquivos=(-f docker-compose.yaml) ;;
  logs) exec docker compose logs -f ;;
  parar) exec docker compose down ;;
  *) echo "uso: ./local.sh [dev|imagem|logs|parar]" >&2; exit 1 ;;
esac

if ! docker network inspect dev-infra-pessoal >/dev/null 2>&1; then
  echo "A infra-local não está no ar: rode ./up.sh no repositório infra-local." >&2
  exit 1
fi

docker compose "${arquivos[@]}" up --detach --build --wait --remove-orphans
echo "Site:    http://justgui.test ($modo)"
echo "E-mails: http://mail.test"
