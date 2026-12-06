// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "./client";
import { hashIp } from "./ipHash";
import { saveA11yPreferences } from "./repositories/a11y";
import { recordConsent } from "./repositories/consent";
import {
  createContactSubmission,
  markContactSent,
} from "./repositories/contact";
import { countPageView } from "./repositories/pageViews";
import { ensureVisitor, hasConsent } from "./repositories/visitors";
import { PURGE_LOCK_KEY, purgeExpired } from "./retention";
import { emptyDatabase, migrate, query, whileLocked } from "./testDb";

describe("ipHash", () => {
  it("hashes ip with salt", () => {
    process.env.VISITOR_IP_SALT = "test-salt";
    const a = hashIp("192.168.1.1");
    const b = hashIp("192.168.1.1");
    expect(a).toBe(b);
    expect(a).not.toBe("192.168.1.1");
  });
});

const visitor = (id: string) => ({
  visitorId: id,
  ipHash: "h",
  userAgent: null,
  acceptLanguage: null,
  path: "/en",
  lang: "en",
});

const lead = (visitorId: string) => ({
  visitorId,
  name: "Test",
  email: "test@example.com",
  message: "Hello",
  lang: "en",
});

const count = async (from: string) =>
  (await query<{ c: number }>(`SELECT count(*)::int AS c FROM ${from}`))[0]?.c;

describe("banco", () => {
  beforeAll(async () => {
    await emptyDatabase();
    await migrate();
  }, 60_000);

  beforeEach(async () => {
    await query(
      `TRUNCATE visitors, visits, contact_submissions, consent_events,
       a11y_preferences, page_views RESTART IDENTITY CASCADE`
    );
  });

  afterAll(async () => {
    await resetDbForTests();
  });

  it("creates the visitor once even with simultaneous requests", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => ensureVisitor(visitor("vid-1")))
    );

    expect(results.filter((result) => result.isNew)).toHaveLength(1);
    expect(await count("visitors")).toBe(1);
    expect(await count("visits")).toBe(5);
  });

  it("records consent, preferences and contact submission", async () => {
    await ensureVisitor(visitor("vid-2"));
    await recordConsent({
      visitorId: "vid-2",
      analyticsGranted: true,
      adGranted: false,
    });
    expect(await hasConsent("vid-2")).toBe(true);

    await saveA11yPreferences({ visitorId: "vid-2", prefsJson: "{}" });
    await saveA11yPreferences({ visitorId: "vid-2", prefsJson: '{"a":1}' });
    expect(await query("SELECT prefs_json FROM a11y_preferences")).toEqual([
      { prefs_json: '{"a":1}' },
    ]);

    await markContactSent(await createContactSubmission(lead("vid-2")));
    expect(await query("SELECT status FROM contact_submissions")).toEqual([
      { status: "sent" },
    ]);
  });

  it("counts simultaneous page views without creating a visitor", async () => {
    await Promise.all(
      Array.from({ length: 10 }, () =>
        countPageView({ path: "/pt", lang: "pt" })
      )
    );

    expect(await query("SELECT count FROM page_views")).toEqual([
      { count: 10 },
    ]);
    expect(await count("visitors")).toBe(0);
  });

  it("purges old data of non-leads and keeps leads", async () => {
    await ensureVisitor(visitor("old"));
    await ensureVisitor(visitor("lead"));
    await ensureVisitor(visitor("recent"));
    await recordConsent({
      visitorId: "old",
      analyticsGranted: true,
      adGranted: false,
    });
    await createContactSubmission(lead("lead"));
    for (const [table, column] of [
      ["visitors", "id"],
      ["visits", "visitor_id"],
    ]) {
      await query(
        `UPDATE ${table} SET created_at = now() - interval '91 days'
         WHERE ${column} IN ('old', 'lead')`
      );
    }

    await purgeExpired(getDb());

    expect(await query("SELECT id FROM visitors ORDER BY id")).toEqual([
      { id: "lead" },
      { id: "recent" },
    ]);
    expect(await count("visits WHERE visitor_id = 'old'")).toBe(0);
    expect(await count("visits WHERE visitor_id = 'lead'")).toBe(1);
    expect(await count("consent_events")).toBe(0);
  });

  it("skips the purge while another copy is doing it", async () => {
    await ensureVisitor(visitor("old"));
    await query("UPDATE visitors SET created_at = now() - interval '91 days'");
    await query("UPDATE visits SET created_at = now() - interval '91 days'");

    await whileLocked(PURGE_LOCK_KEY, () => purgeExpired(getDb()));
    expect(await count("visitors")).toBe(1);

    await purgeExpired(getDb());
    expect(await count("visitors")).toBe(0);
  });
});
