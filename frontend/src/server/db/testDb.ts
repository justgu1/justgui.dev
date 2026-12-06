// Apoio aos testes de banco. Apaga tudo: só aceita bancos terminados em _test.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import pg from "pg";

const run = promisify(execFile);
const root = fileURLToPath(new URL("../../..", import.meta.url));

export async function query<T extends pg.QueryResultRow>(
  sql: string
): Promise<T[]> {
  const url = process.env.DATABASE_URL ?? "";
  if (!new URL(url).pathname.endsWith("_test")) {
    throw new Error("o banco de teste precisa terminar em _test");
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query<T>(sql)).rows;
  } finally {
    await client.end();
  }
}

export async function emptyDatabase(): Promise<void> {
  // o esquema "drizzle" guarda o que já foi aplicado
  await query(
    "DROP SCHEMA IF EXISTS drizzle, public CASCADE; CREATE SCHEMA public"
  );
}

/** O mesmo comando que o entrypoint do container roda. */
export async function migrate(): Promise<void> {
  await run("node", ["scripts/migrate.mjs"], { cwd: root });
}

/** Segura uma trava em outra conexão, como faria outra cópia. */
export async function whileLocked(
  key: number,
  work: () => Promise<void>
): Promise<void> {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [key]);
    await work();
  } finally {
    await client.end();
  }
}
