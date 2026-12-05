import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { runMigrations } from "./migrate";
import { purgeExpired } from "./retention";

function normalizeEnv(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.trim();
}

export function getDatabasePath(): string {
  return normalizeEnv(process.env.DATABASE_PATH) ?? "./data/justgui.sqlite";
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

let dbInstance: Database.Database | null = null;
let purgeTimer: NodeJS.Timeout | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const dbPath = getDatabasePath();
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  dbInstance = new Database(dbPath);
  dbInstance.pragma("journal_mode = WAL");
  dbInstance.pragma("foreign_keys = ON");
  runMigrations(dbInstance);
  purgeExpired(dbInstance);
  const db = dbInstance;
  purgeTimer = setInterval(() => purgeExpired(db), ONE_DAY_MS);
  purgeTimer.unref();
  return dbInstance;
}

/** Reset singleton — for tests only. */
export function resetDbForTests(): void {
  if (purgeTimer) {
    clearInterval(purgeTimer);
    purgeTimer = null;
  }
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function initDbForTests(): Database.Database {
  resetDbForTests();
  process.env.DATABASE_PATH = ":memory:";
  return getDb();
}
