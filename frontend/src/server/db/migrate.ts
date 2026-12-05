import type Database from "better-sqlite3";

// Embutidas no build: ler do disco falha na versão publicada, que não leva os .sql.
const migrations = import.meta.glob<string>("./migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
});

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const applied = new Set(
    db
      .prepare("SELECT version FROM schema_migrations")
      .all()
      .map((row) => (row as { version: string }).version)
  );

  for (const [path, sql] of Object.entries(migrations).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const version = path.slice(path.lastIndexOf("/") + 1);
    if (applied.has(version)) continue;
    db.exec(sql);
    db.prepare("INSERT INTO schema_migrations (version) VALUES (?)").run(
      version
    );
  }
}
