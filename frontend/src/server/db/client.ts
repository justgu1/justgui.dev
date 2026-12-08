import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { Db } from "./types";
import { errorFields, log } from "../telemetry/log";

// o site funciona sem banco, então não pode ficar esperando por ele
const CONNECT_TIMEOUT_MS = 2000;

let pool: pg.Pool | null = null;
let instance: Db | null = null;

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
    log("error", "db idle connection failed", errorFields(error));
  });
  instance = drizzle({ client: pool });
  return instance;
}

/** Reset singleton — for tests only. */
export async function resetDbForTests(): Promise<void> {
  await pool?.end();
  pool = null;
  instance = null;
}
