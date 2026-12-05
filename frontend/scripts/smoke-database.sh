#!/usr/bin/env bash
# Grava um consentimento pela API e confere a linha no banco do container.
# Uso: smoke-database.sh <container> <url>
set -euo pipefail
container=$1
url=$2
jar=$(mktemp)
trap 'rm -f "$jar"' EXIT

curl -sf -c "$jar" -o /dev/null "$url/"
curl -sf -b "$jar" -o /dev/null -X POST "$url/api/consent" \
  -H 'Content-Type: application/json' -d '{"analyticsGranted":false}'

docker exec "$container" node -e '
  const Database = require("better-sqlite3");
  const db = new Database(process.env.DATABASE_PATH, { readonly: true });
  for (const table of ["visitors", "consent_events"]) {
    const { c } = db.prepare("SELECT count(*) AS c FROM " + table).get();
    console.log(table + ": " + c);
    if (c < 1) process.exit(1);
  }
'
