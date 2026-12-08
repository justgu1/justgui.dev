// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { emptyDatabase, migrate, query } from "./testDb";

const folder = new URL("../../../drizzle/", import.meta.url);
const files = readdirSync(folder)
  .filter((name) => name.endsWith(".sql"))
  .sort();

const run = (name: string) =>
  query(readFileSync(new URL(name, folder), "utf8"));

const applied = async () =>
  (
    await query<{ c: number }>(
      "SELECT count(*)::int AS c FROM drizzle.__drizzle_migrations"
    )
  )[0]?.c;

describe("migrate", () => {
  beforeAll(async () => {
    await emptyDatabase();
  });

  it("applies once when two copies start together", async () => {
    await Promise.all([migrate(), migrate()]);

    expect(await applied()).toBe(files.length);
    expect(
      await query("SELECT count(*)::int AS c FROM contact_submissions")
    ).toEqual([{ c: 0 }]);
  }, 60_000);

  it("does nothing on the next start", async () => {
    await migrate();

    expect(await applied()).toBe(files.length);
  }, 60_000);
});

describe("fim da medição própria", () => {
  it("apaga os dados de visitantes e mantém os contatos", async () => {
    await emptyDatabase();
    const [first, ...rest] = files;
    await run(first as string);
    await query(`
      INSERT INTO visitors (id) VALUES ('v');
      INSERT INTO visits (visitor_id, path) VALUES ('v', '/en');
      INSERT INTO consent_events (visitor_id) VALUES ('v');
      INSERT INTO a11y_preferences (visitor_id, prefs_json) VALUES ('v', '{}');
      INSERT INTO page_views (day, path, lang) VALUES (current_date, '/en', 'en');
      INSERT INTO contact_submissions (visitor_id, name, email, message, lang)
        VALUES ('v', 'a', 'a@example.com', 'm', 'en');
    `);

    for (const name of rest) await run(name);

    for (const table of [
      "visitors",
      "visits",
      "consent_events",
      "a11y_preferences",
      "page_views",
    ]) {
      expect(await query(`SELECT 1 FROM ${table}`), table).toEqual([]);
    }
    expect(
      await query("SELECT email, visitor_id FROM contact_submissions")
    ).toEqual([{ email: "a@example.com", visitor_id: null }]);
  });
});
