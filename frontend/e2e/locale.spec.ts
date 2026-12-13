import { expect, test } from "./fixtures";

const PT_ACCEPT = { "Accept-Language": "pt-BR,pt;q=0.9" };

test("redirects / to /pt when Accept-Language is pt-BR", async ({
  request,
}) => {
  const response = await request.get("/", {
    headers: PT_ACCEPT,
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
  expect(response.headers().location).toMatch(/\/pt\/?$/);
});

// só o endereço sem idioma negocia: os outros são cacheados na borda
test("keeps /en when Accept-Language is pt-BR", async ({ request }) => {
  const response = await request.get("/en", {
    headers: PT_ACCEPT,
    maxRedirects: 0,
  });
  expect(response.status()).toBe(200);
});

test("redirects / to the language chosen before", async ({ request }) => {
  const response = await request.get("/", {
    headers: { ...PT_ACCEPT, Cookie: "justgui_lang=es" },
    maxRedirects: 0,
  });
  expect(response.headers().location).toMatch(/\/es\/?$/);
});

test("keeps /pt when Accept-Language is en-US", async ({ request }) => {
  const response = await request.get("/pt", {
    headers: { "Accept-Language": "en-US,en;q=0.9" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(200);
});
