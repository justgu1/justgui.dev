#!/usr/bin/env bash
# Confere, na imagem rodando, que as migrations foram aplicadas e que visitar o
# site e aceitar analytics não grava nada sobre o visitante.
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

expect_rows() {
  local label=$1 expected=$2 got
  got=$(rows "$3")
  echo "$label: $got (esperado $expected)"
  [ "$got" -eq "$expected" ]
}

migrations=$(docker exec "$container" sh -c 'ls drizzle/*.sql | wc -l')
expect_rows migrations "$migrations" \
  "SELECT count(*) AS c FROM drizzle.__drizzle_migrations"

curl -sf -o /dev/null "$url/en"
curl -sf -o /dev/null -b justgui_analytics_consent=1 -X POST "$url/api/consent" \
  -H 'Content-Type: application/json' -d '{"analyticsGranted":true}'
sleep 2
for table in visitors visits consent_events a11y_preferences page_views; do
  expect_rows "$table" 0 "SELECT count(*) AS c FROM $table"
done
