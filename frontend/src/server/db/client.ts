import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { purgeExpired } from "./retention";
import type { Db } from "./types";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
// o site funciona sem banco, então não pode ficar esperando por ele
const CONNECT_TIMEOUT_MS = 2000;

let pool: pg.Pool | null = null;
let instance: Db | null = null;
let purgeTimer: NodeJS.Timeout | null = null;

function purge(db: Db): void {
  purgeExpired(db).catch((error: Error) => {
    console.error("[db] purge failed:", error.message);
  });
}

export function getDb(): Db {
  if (instance) return instance;

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("Missing environment variable: DATABASE_URL");
  }

  pool = new pg.Pool({
    connectionString,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
  });
  // sem isto, uma conexão parada que cai derruba o processo
  pool.on("error", (error) => {
    console.error("[db] idle connection failed:", error.message);
  });
  const db = drizzle({ client: pool });
  instance = db;
  purge(db);
  purgeTimer = setInterval(() => purge(db), ONE_DAY_MS);
  purgeTimer.unref();
  return db;
}

/** Reset singleton — for tests only. */
export async function resetDbForTests(): Promise<void> {
  if (purgeTimer) {
    clearInterval(purgeTimer);
    purgeTimer = null;
  }
  await pool?.end();
  pool = null;
  instance = null;
}
