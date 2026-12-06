#!/usr/bin/env bash
# Confere, na imagem rodando, que o banco grava conforme o consentimento.
# Uso: smoke-database.sh <container> <url>
set -euo pipefail
container=$1
url=$2

rows() {
  docker exec "$container" node -e '
    const { Client } = require("pg");
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    (async () => {
      await client.connect();
      const result = await client.query(process.argv[1]);
      console.log(result.rows[0].c);
      await client.end();
    })();
  ' "$1"
}

views() { rows "SELECT COALESCE(sum(count), 0) AS c FROM page_views"; }
total() { rows "SELECT count(*) AS c FROM $1"; }

# a página não espera a gravação, então a contagem pode demorar um instante
expect_value() {
  local label=$1 expected=$2 got
  shift 2
  for _ in $(seq 20); do
    got=$("$@")
    [ "$got" -eq "$expected" ] && break
    sleep 0.5
  done
  echo "$label: $got (esperado $expected)"
  [ "$got" -eq "$expected" ]
}

views_before=$(views)
visitors_before=$(total visitors)
events_before=$(total consent_events)

curl -sf -o /dev/null "$url/en"
expect_value page_views $((views_before + 1)) views
expect_value visitors "$visitors_before" total visitors

curl -sf -o /dev/null -b justgui_analytics_consent=1 -X POST "$url/api/consent" \
  -H 'Content-Type: application/json' -d '{"analyticsGranted":true}'
expect_value visitors $((visitors_before + 1)) total visitors
expect_value consent_events $((events_before + 1)) total consent_events
