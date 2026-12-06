// @vitest-environment node
import { readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { emptyDatabase, migrate, query } from "./testDb";

const files = readdirSync(new URL("../../../drizzle", import.meta.url)).filter(
  (name) => name.endsWith(".sql")
);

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
    expect(await query("SELECT count(*)::int AS c FROM visitors")).toEqual([
      { c: 0 },
    ]);
  }, 60_000);

  it("does nothing on the next start", async () => {
    await migrate();

    expect(await applied()).toBe(files.length);
  }, 60_000);
});
