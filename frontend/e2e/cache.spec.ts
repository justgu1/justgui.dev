import { expect, test } from "@playwright/test";

// docs/specs/cache.md: a página pública é a mesma para quem quer que peça
const PUBLIC_PATHS = ["/pt", "/en", "/es", "/pt/privacy"];
const VISITOR = {
  "Accept-Language": "pt-BR,pt;q=0.9",
  Cookie: "justgui_lang=es; justgui_welcome=1; justgui_analytics_consent=1",
};

for (const path of PUBLIC_PATHS) {
  test(`${path} é igual para dois visitantes e não grava cookie`, async ({
    request,
  }) => {
    const first = await request.get(path, { maxRedirects: 0 });
    const second = await request.get(path, {
      headers: VISITOR,
      maxRedirects: 0,
    });

    for (const response of [first, second]) {
      expect(response.status()).toBe(200);
      expect(response.headers()["set-cookie"]).toBeUndefined();
      expect(response.headers()["cache-control"]).toBe("public, max-age=0");
      expect(response.headers()["cloudflare-cdn-cache-control"]).toContain(
        "max-age="
      );
    }
    expect(await second.text()).toBe(await first.text());
  });
}

test("a rota de API continua gravando cookie", async ({ request }) => {
  const response = await request.post("/api/consent", {
    data: { analyticsGranted: true },
  });
  expect(response.headers()["set-cookie"]).toContain("justgui_welcome=1");
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("o que não é público sai com no-store", async ({ request }) => {
  for (const path of ["/", "/version", "/ready", "/nao-existe"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.headers()["cache-control"], path).toContain("no-store");
  }
});
