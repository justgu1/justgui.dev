// Prepara o banco antes de o servidor subir. Seguro com várias cópias subindo
// juntas: uma trabalha e as outras esperam a trava (docs/adr/0001).
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const LOCK_KEY = 4_820_001;
const root = fileURLToPath(new URL("..", import.meta.url));

if (!process.env.DATABASE_URL) {
  console.error(
    JSON.stringify({ level: "error", message: "migrate sem DATABASE_URL" })
  );
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);

  await migrate(drizzle({ client }), {
    migrationsFolder: `${root}drizzle`,
  });
  console.log(
    JSON.stringify({ level: "info", message: "migrate banco em dia" })
  );
} finally {
  // encerrar a conexão libera a trava
  await client.end();
}
