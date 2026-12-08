#!/usr/bin/env bash
# Ambiente local em http://justgui.test
#   ./local.sh          desenvolvimento
#   ./local.sh imagem   a mesma imagem que vai para produção
#   ./local.sh telemetria   como `imagem`, com um coletor que imprime os sinais
#   ./local.sh logs     acompanha os logs
#   ./local.sh parar    derruba (os dados ficam)
set -euo pipefail
cd "$(dirname "$0")"

modo="${1:-dev}"
case "$modo" in
  dev) arquivos=() ;;
  imagem) arquivos=(-f docker-compose.yaml) ;;
  telemetria)
    arquivos=(-f docker-compose.yaml --profile telemetria)
    export OTEL_EXPORTER_OTLP_ENDPOINT=http://justgui_coletor:4318
    ;;
  logs) exec docker compose logs -f ;;
  parar) exec docker compose down ;;
  *) echo "uso: ./local.sh [dev|imagem|telemetria|logs|parar]" >&2; exit 1 ;;
esac

if ! docker network inspect dev-infra-pessoal >/dev/null 2>&1; then
  echo "A infra-local não está no ar: rode ./up.sh no repositório infra-local." >&2
  exit 1
fi

credenciais="${INFRA_LOCAL_DIR:-$HOME/orca/infra-local}/projects/justgui.env"
if [ ! -f "$credenciais" ]; then
  echo "Falta o banco: rode ./provision.sh justgui no repositório infra-local." >&2
  exit 1
fi
DATABASE_URL=$(sed -n 's/^DATABASE_URL=//p' "$credenciais")
REDIS_URL=$(sed -n 's/^REDIS_URL=//p' "$credenciais")
REDIS_PREFIX=$(sed -n 's/^REDIS_PREFIX=//p' "$credenciais")
export DATABASE_URL REDIS_URL REDIS_PREFIX

docker compose "${arquivos[@]}" up --detach --build --wait --remove-orphans
echo "Site:    http://justgui.test ($modo)"
echo "E-mails: http://mail.test"
