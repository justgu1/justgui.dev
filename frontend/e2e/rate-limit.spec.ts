// Cada teste usa um IP de borda próprio, para não dividir a contagem com os
// outros. Só vale sem a borda na frente: ela sobrescreve esse cabeçalho.
import { expect, test } from "@playwright/test";

const headers = () => ({
  "cf-connecting-ip": `e2e-${Date.now()}-${Math.random()}`,
});

const cv = "/cv/GuilhermeSantos-Curriculo-2026.pdf";

test("cv is cached by the edge, revalidated and limited", async ({
  request,
}) => {
  const visitor = headers();
  const first = await request.get(cv, { headers: visitor });
  expect(first.status()).toBe(200);
  expect(first.headers()["content-type"]).toBe("application/pdf");
  expect(first.headers()["cache-control"]).toContain("s-maxage=");
  expect(first.headers()["cache-control"]).toContain("max-age=0");

  const etag = first.headers()["etag"] ?? "";
  const again = await request.get(cv, {
    headers: { ...visitor, "if-none-match": etag },
  });
  expect(again.status()).toBe(304);

  for (let i = 0; i < 3; i += 1) {
    await request.get(cv, { headers: visitor });
  }
  const blocked = await request.get(cv, { headers: visitor });
  expect(blocked.status()).toBe(429);
  expect(Number(blocked.headers()["retry-after"])).toBeGreaterThan(0);
});

test("contact form explains the limit and keeps what was typed", async ({
  context,
  page,
}) => {
  await context.addInitScript(() => {
    localStorage.setItem("justgui.welcome.done", "1");
  });
  await context.addCookies([
    { name: "justgui_welcome", value: "1", url: "http://127.0.0.1:4321" },
  ]);
  const visitor = headers();
  await context.setExtraHTTPHeaders(visitor);
  // três envios inválidos gastam a janela sem mandar e-mail
  for (let i = 0; i < 3; i += 1) {
    await page.request.post("/api/contact", { headers: visitor, data: {} });
  }

  await page.goto("/pt/");
  await page.locator("#contact-form-name").fill("Guilherme");
  await page.locator("#contact-form-email").fill("hello@example.com");
  await page.locator("#contact-form-message").fill("Olá");
  await page.locator(".contact-submit").click();

  await expect(page.locator(".contact-form-notice")).toContainText(
    "Muitas tentativas"
  );
  await expect(page.locator("#contact-form-name")).toHaveValue("Guilherme");
});
