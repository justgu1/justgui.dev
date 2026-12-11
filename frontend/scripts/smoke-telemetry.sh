#!/usr/bin/env bash
# Prova da telemetria contra a imagem: o contato vira um trace de ponta a ponta,
# as métricas saem e nenhum valor-isca aparece em span, métrica ou log.
# uso: bash scripts/smoke-telemetry.sh <imagem>
set -euo pipefail

IMAGE=${1:?informe a imagem}
NET=jg-telemetria
PORT=${SMOKE_PORT:-14321}
URL=http://127.0.0.1:$PORT
TOKEN=token-de-teste
tmp=$(mktemp -d)
chmod 755 "$tmp"
names=(jgt-collector jgt-pg jgt-redis jgt-mail jgt-web jgt-web2)

cleanup() {
  docker rm -f "${names[@]}" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT
cleanup
mkdir -p "$tmp" && chmod 755 "$tmp"

fail() {
  echo "FALHOU: $1" >&2
  docker logs jgt-web 2>&1 | tail -30 >&2 || true
  exit 1
}

cat >"$tmp/collector.yaml" <<EOF
extensions:
  bearertokenauth:
    token: $TOKEN
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318
        auth:
          authenticator: bearertokenauth
exporters:
  debug:
    verbosity: detailed
service:
  extensions: [bearertokenauth]
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [debug]
    metrics:
      receivers: [otlp]
      exporters: [debug]
EOF
chmod 644 "$tmp/collector.yaml"

docker network create "$NET" >/dev/null
docker run -d --name jgt-collector --network "$NET" -v "$tmp:/etc/smoke:ro" \
  otel/opentelemetry-collector-contrib:0.158.0 --config=/etc/smoke/collector.yaml >/dev/null
docker run -d --name jgt-pg --network "$NET" -e POSTGRES_PASSWORD=postgres postgres:17-alpine >/dev/null
docker run -d --name jgt-redis --network "$NET" redis:8.0-alpine >/dev/null
docker run -d --name jgt-mail --network "$NET" axllent/mailpit:v1.27 >/dev/null
for _ in $(seq 40); do
  docker exec jgt-pg pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1 && break
  sleep 1
done

run_web() { # nome, porta
  docker run -d --name "$1" --network "$NET" -p "127.0.0.1:$2:4321" \
    -e PUBLIC_APP_ENV=production -e PUBLIC_SITE_URL="$URL" \
    -e PUBLIC_WHATSAPP_NUMBER=5511900000000 \
    -e DATABASE_URL=postgresql://postgres:postgres@jgt-pg:5432/postgres \
    -e REDIS_URL=redis://jgt-redis:6379 -e VISITOR_IP_SALT=smoke \
    -e SMTP_HOST=jgt-mail -e SMTP_PORT=1025 -e SMTP_REQUIRE_TLS=false \
    -e SMTP_USER=smoke -e SMTP_PASSWORD=smoke \
    -e SMTP_FROM=isca-remetente@example.com -e CONTACT_TO=isca-dono@example.com \
    -e OTEL_EXPORTER_OTLP_ENDPOINT=http://jgt-collector:4318 \
    -e "OTEL_EXPORTER_OTLP_HEADERS=authorization=Bearer%20$TOKEN" \
    -e OTEL_RESOURCE_ATTRIBUTES=service.name=justgui-web,service.namespace=justgui,deployment.environment.name=teste,customer.id=interno \
    -e OTEL_METRIC_EXPORT_INTERVAL=2000 \
    "$IMAGE" >/dev/null
  curl -sf --retry 40 --retry-delay 1 --retry-all-errors -o /dev/null "http://127.0.0.1:$2/robots.txt" ||
    fail "o app $1 não subiu"
}

contact() { # ip -> status
  curl -s -o /dev/null -w '%{http_code}' -X POST "$URL/api/contact?q=IscaQuery" \
    -H 'content-type: application/json' -H 'x-lang: pt' -H "origin: $URL" \
    -H "cf-connecting-ip: $1" -H 'user-agent: IscaAgente' -H 'cookie: x=IscaCookie' \
    -d '{"name":"Iscanome Silva","email":"isca-visitante@example.com","message":"IscaMensagem com tamanho suficiente para passar"}'
}

run_web jgt-web "$PORT"
run_web jgt-web2 "$((PORT + 1))"
curl -sf -o /dev/null "$URL/pt/?q=IscaQuery" -H 'user-agent: IscaAgente' || fail "a página não respondeu"
[ "$(contact 203.0.113.77)" = 200 ] || fail "contato com sucesso"
for _ in 1 2 3; do contact 203.0.113.77 >/dev/null; done # passa do limite
docker stop jgt-mail >/dev/null
# a resposta não depende do e-mail: com o SMTP fora o contato fica na fila
[ "$(contact 203.0.113.78)" = 200 ] || fail "contato com SMTP fora deveria ser guardado e responder 200"
sleep 10

out=$(docker logs jgt-collector 2>&1)
web=$(docker logs jgt-web 2>&1)

want() { grep -qE -- "$1" <<<"$out" || fail "não saiu: $2"; }
want 'Name +: POST /api/contact' "span do contato"
want 'Name +: contact.deliver' "span da fila"
want 'Name +: smtp.send' "span do SMTP"
want 'Name: app.contact.pending' "métrica de pendentes"
want 'Name: app.contact.delivery.duration' "métrica do tempo até o envio"
want 'db.system.name: Str\(postgresql\)' "span do banco"
want 'db.system.name: Str\(redis\)' "span do Redis"
want 'Name: http.server.request.duration' "métrica HTTP em segundos"
want 'Name: app.contact.submissions' "métrica de contato"
want 'Name: app.ratelimit.blocked' "métrica de bloqueio"
want 'http.route: Str\(/\[lang\]' "rota pelo padrão"
want 'deployment.environment.name: Str\(teste\)' "ambiente"
want 'service.version: Str\(' "versão"
want 'service.instance.id: Str\(' "cópia"

# a requisição grava no banco; o envio tem o próprio trace, com o e-mail
names_of() { # span que identifica o trace
  local id
  id=$(awk -v n="$1" '/Trace ID +:/{t=$NF} /Name +:/{s=$0; sub(/.*Name +: /,"",s); if (s==n) {print t; exit}}' <<<"$out")
  awk -v id="$id" '/Trace ID +:/{t=$NF} t==id && /Name +:/{sub(/.*Name +: /,""); print}' <<<"$out"
}
request=$(names_of 'POST /api/contact')
grep -qE 'pg|INSERT|postgres' <<<"$request" || fail "o banco não está no trace da requisição"
! grep -q 'smtp.send' <<<"$request" || fail "o e-mail ainda está dentro da requisição"
delivery=$(names_of 'contact.deliver')
grep -q 'smtp.send' <<<"$delivery" || fail "o SMTP não está no trace do envio"
echo "trace da requisição:" && sed 's/^/  /' <<<"$request"
echo "trace do envio:" && sed 's/^/  /' <<<"$delivery"

# prontidão carrega o app e não entra nas métricas
[ "$(curl -s -o /dev/null -w '%{http_code}' "$URL/ready")" = 200 ] || fail "/ready não respondeu"

# iscas começam a palavra: "discarded" não conta
leaked=$(grep -oiE '\<isca[a-z-]*(@example\.com)?|203\.0\.113\.7[78]' <<<"$out$web" | sort -u || true)
[ -z "$leaked" ] || fail "dado pessoal na telemetria ou no log: $leaked"

grep -q '"message":"contact envio falhou".*"trace_id":"[0-9a-f]\{32\}"' <<<"$web" || fail "log sem trace_id"
grep -q '"message":"ratelimit bloqueado"' <<<"$web" || fail "log de bloqueio"

# destino fora do ar não atrasa nem derruba o app
docker stop jgt-collector >/dev/null
for _ in $(seq 20); do
  code=$(curl -s -m 2 -o /dev/null -w '%{http_code}' "$URL/pt/")
  [ "$code" = 200 ] || fail "sem o coletor a página respondeu $code"
done

# desligamento envia o pendente sem prender o processo
start=$(date +%s)
docker stop -t 20 jgt-web >/dev/null
[ $(($(date +%s) - start)) -lt 10 ] || fail "desligamento demorou"

echo "telemetria ok"
