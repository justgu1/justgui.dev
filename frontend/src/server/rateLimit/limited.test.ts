import type { APIContext } from "astro";
import { describe, expect, it } from "vitest";
import { limited } from "./limited";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "ALL"];

const routes = import.meta.glob<Record<string, unknown>>(
  ["../../pages/api/**/*.ts", "../../pages/cv/**/*.ts"],
  { eager: true }
);

function context(ip: string): APIContext {
  return {
    request: new Request("http://localhost/x", {
      headers: { "cf-connecting-ip": ip },
    }),
    clientAddress: "10.0.0.1",
  } as unknown as APIContext;
}

describe("toda rota de API e de download declara o limite", () => {
  it("encontra as rotas", () => {
    expect(Object.keys(routes).length).toBeGreaterThanOrEqual(3);
  });

  it.each(Object.entries(routes))("%s", (_, module) => {
    const handlers = METHODS.filter((method) => method in module);
    expect(handlers.length).toBeGreaterThan(0);
    for (const method of handlers) {
      expect(module[method], method).toHaveProperty("rateLimit.max");
    }
  });
});

describe("limited", () => {
  it("responde 429 com Retry-After, por IP da borda", async () => {
    const route = limited(
      { name: "limited-test", max: 1, windowSec: 60 },
      () => new Response("ok")
    );
    expect((await route(context("1.1.1.1"))).status).toBe(200);
    const blocked = await route(context("1.1.1.1"));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(blocked.headers.get("Cache-Control")).toBe("no-store");
    expect((await route(context("2.2.2.2"))).status).toBe(200);
  });
});

describe("visitante simulado pelo k6", () => {
  const withHeaders = (headers: Record<string, string>): APIContext =>
    ({
      request: new Request("http://localhost/x", { headers }),
      clientAddress: "10.0.0.1",
    }) as unknown as APIContext;
  const route = () =>
    limited(
      { name: "limited-k6", max: 1, windowSec: 60 },
      () => new Response("ok")
    );

  it("com o segredo certo, cada visitante simulado tem o seu limite", async () => {
    process.env.LOAD_TEST_TOKEN = "segredo-de-teste";
    try {
      const r = route();
      const a = {
        "x-load-test": "segredo-de-teste",
        "x-load-test-visitor": "a",
      };
      const b = {
        "x-load-test": "segredo-de-teste",
        "x-load-test-visitor": "b",
      };
      expect((await r(withHeaders(a))).status).toBe(200);
      expect((await r(withHeaders(a))).status).toBe(429);
      expect((await r(withHeaders(b))).status).toBe(200);
    } finally {
      delete process.env.LOAD_TEST_TOKEN;
    }
  });

  it("sem o segredo configurado ou com segredo errado, os cabeçalhos são ignorados", async () => {
    const r = route();
    const h = {
      "x-load-test": "segredo-de-teste",
      "x-load-test-visitor": "c",
      "cf-connecting-ip": "198.51.100.9",
    };
    expect((await r(withHeaders(h))).status).toBe(200);
    expect(
      (await r(withHeaders({ ...h, "x-load-test-visitor": "d" }))).status
    ).toBe(429);
  });
});
