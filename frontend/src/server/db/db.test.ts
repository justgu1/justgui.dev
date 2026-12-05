import { describe, expect, it, beforeEach } from "vitest";
import { initDbForTests, resetDbForTests } from "./client";
import { hashIp } from "./ipHash";
import { ensureVisitor, hasConsent } from "./repositories/visitors";
import { recordConsent } from "./repositories/consent";
import { countPageView } from "./repositories/pageViews";
import { purgeExpired } from "./retention";
import {
  createContactSubmission,
  markContactSent,
} from "./repositories/contact";

describe("ipHash", () => {
  it("hashes ip with salt", () => {
    process.env.VISITOR_IP_SALT = "test-salt";
    const a = hashIp("192.168.1.1");
    const b = hashIp("192.168.1.1");
    expect(a).toBe(b);
    expect(a).not.toBe("192.168.1.1");
  });
});

describe("db repositories", () => {
  beforeEach(() => {
    resetDbForTests();
    initDbForTests();
  });

  it("creates visitor and visit on first ensure", () => {
    const { isNew } = ensureVisitor({
      visitorId: "vid-1",
      ipHash: "hash1",
      userAgent: "test",
      acceptLanguage: "pt-BR",
      path: "/pt/",
      lang: "pt",
    });
    expect(isNew).toBe(true);
  });

  it("records consent and contact submission", () => {
    const db = initDbForTests();
    ensureVisitor({
      visitorId: "vid-2",
      ipHash: "hash2",
      userAgent: null,
      acceptLanguage: null,
      path: "/en/",
      lang: "en",
    });
    recordConsent({
      visitorId: "vid-2",
      analyticsGranted: true,
      adGranted: false,
    });
    expect(hasConsent(db, "vid-2")).toBe(true);

    const id = createContactSubmission({
      visitorId: "vid-2",
      name: "Test",
      email: "test@example.com",
      message: "Hello",
      lang: "en",
    });
    markContactSent(id);
  });
});

describe("privacy", () => {
  beforeEach(() => {
    resetDbForTests();
  });

  const visitor = (id: string) => ({
    visitorId: id,
    ipHash: "h",
    userAgent: null,
    acceptLanguage: null,
    path: "/en",
    lang: "en",
  });

  const count = (db: ReturnType<typeof initDbForTests>, sql: string) =>
    (db.prepare(`SELECT count(*) AS c FROM ${sql}`).get() as { c: number }).c;

  it("counts page views without creating a visitor", () => {
    const db = initDbForTests();
    countPageView({ path: "/pt", lang: "pt" });
    countPageView({ path: "/pt", lang: "pt" });
    expect(db.prepare("SELECT count FROM page_views").get()).toEqual({
      count: 2,
    });
    expect(count(db, "visitors")).toBe(0);
  });

  it("purges old data of non-leads and keeps leads", () => {
    const db = initDbForTests();
    ensureVisitor(visitor("old"));
    ensureVisitor(visitor("lead"));
    ensureVisitor(visitor("recent"));
    recordConsent({
      visitorId: "old",
      analyticsGranted: true,
      adGranted: false,
    });
    createContactSubmission({
      visitorId: "lead",
      name: "Test",
      email: "test@example.com",
      message: "Hello",
      lang: "en",
    });
    for (const table of ["visitors", "visits"]) {
      const column = table === "visitors" ? "id" : "visitor_id";
      db.prepare(
        `UPDATE ${table} SET created_at = datetime('now', '-91 days')
         WHERE ${column} IN ('old', 'lead')`
      ).run();
    }

    purgeExpired(db);

    expect(db.prepare("SELECT id FROM visitors ORDER BY id").all()).toEqual([
      { id: "lead" },
      { id: "recent" },
    ]);
    expect(count(db, "visits WHERE visitor_id = 'old'")).toBe(0);
    expect(count(db, "visits WHERE visitor_id = 'lead'")).toBe(1);
    expect(count(db, "consent_events")).toBe(0);
  });
});
