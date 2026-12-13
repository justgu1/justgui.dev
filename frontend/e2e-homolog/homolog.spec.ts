import { expect, test } from "@playwright/test";
import { accessHeaders } from "../playwright.homolog.config";

const expectedCommit = process.env.EXPECTED_COMMIT;
const mailpitUrl =
  process.env.MAILPIT_URL ?? "https://mail-homolog.justgui.dev";

test.describe("homologação", () => {
  test("sem o token de serviço a proteção barra", async ({ playwright }) => {
    const anon = await playwright.request.newContext({
      baseURL: process.env.HOMOLOG_URL ?? "https://homolog.justgui.dev",
      extraHTTPHeaders: {
        "CF-Access-Client-Id": "",
        "CF-Access-Client-Secret": "",
      },
    });
    const res = await anon.get("/version", { maxRedirects: 0 });
    expect([301, 302, 401, 403]).toContain(res.status());
    await anon.dispose();
  });

  test("/version devolve o commit publicado", async ({ request }) => {
    const res = await request.get("/version");
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.commit).toMatch(/^[0-9a-f]{40}$/);
    if (expectedCommit) expect(body.commit).toBe(expectedCommit);
  });

  test("robots bloqueia e a página não é indexável", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /");
    const html = await (await request.get("/pt/")).text();
    expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);
  });

  test("a página pública vem da borda na segunda visita", async ({
    request,
  }) => {
    await expect
      .poll(async () => (await request.get("/pt")).headers()["cf-cache-status"])
      .toBe("HIT");
    const version = await request.get("/version");
    expect(version.headers()["cf-cache-status"]).not.toBe("HIT");
  });

  test("páginas respondem nos dois idiomas", async ({ request }) => {
    for (const lang of ["pt", "en"]) {
      const res = await request.get(`/${lang}/`);
      expect(res.status(), lang).toBe(200);
    }
  });

  test("contato chega no Mailpit", async ({ request }) => {
    const marker = `e2e-${Date.now()}`;
    const res = await request.post("/api/contact", {
      data: {
        name: marker,
        email: "e2e@homolog.invalid",
        message: `Mensagem automática de teste ${marker}`,
      },
      headers: { "x-lang": "pt" },
    });
    expect(res.status()).toBe(200);

    await expect
      .poll(
        async () => {
          const r = await request.get(
            `${mailpitUrl}/api/v1/search?query=${encodeURIComponent(marker)}`,
            { headers: accessHeaders() }
          );
          if (!r.ok()) return 0;
          return (await r.json()).messages_count as number;
        },
        { timeout: 30_000, intervals: [1000] }
      )
      .toBeGreaterThan(0);
  });
});
