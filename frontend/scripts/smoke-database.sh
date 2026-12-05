#!/usr/bin/env bash
# Confere, na imagem rodando, que o banco grava conforme o consentimento.
# Uso: smoke-database.sh <container> <url>
set -euo pipefail
container=$1
url=$2

rows() {
  docker exec "$container" node -e '
    const Database = require("better-sqlite3");
    const db = new Database(process.env.DATABASE_PATH, { readonly: true });
    const sql = "SELECT count(*) AS c FROM " + process.argv[1];
    console.log(db.prepare(sql).get().c);
  ' "$1"
}

expect_rows() {
  local got
  got=$(rows "$1")
  echo "$1: $got"
  [ "$got" "$2" "$3" ]
}

curl -sf -o /dev/null "$url/en"
expect_rows page_views -ge 1
expect_rows visitors -eq 0

curl -sf -o /dev/null -b justgui_analytics_consent=1 -X POST "$url/api/consent" \
  -H 'Content-Type: application/json' -d '{"analyticsGranted":true}'
expect_rows visitors -eq 1
expect_rows consent_events -eq 1
