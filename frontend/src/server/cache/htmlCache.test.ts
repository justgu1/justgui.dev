// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { serve, type Entry, type EntryStore } from "./htmlCache";

function memory() {
  const data = new Map<string, Entry>();
  const store: EntryStore = {
    get: (key) => Promise.resolve(data.get(key) ?? null),
    set: (key, entry) => {
      data.set(key, entry);
      return Promise.resolve();
    },
  };
  return { data, store };
}

const get = (path: string, method = "GET") => ({
  method,
  url: new URL(path, "http://site.test"),
});

const page = (headers: Record<string, string> = {}, status = 200) =>
  vi.fn(() =>
    Promise.resolve(
      new Response("<p>oi</p>", {
        status,
        headers: { "Content-Type": "text/html", ...headers },
      })
    )
  );

const EDGE = { "CDN-Cache-Control": "max-age=60" };

describe("serve", () => {
  it("renderiza uma vez a página pública e repete a resposta", async () => {
    const { data, store } = memory();
    const render = page(EDGE);

    const first = await serve(get("/pt"), render, store, "p:");
    const second = await serve(get("/pt"), render, store, "p:");

    expect(render).toHaveBeenCalledTimes(1);
    expect([...data.keys()]).toEqual(["p:/pt"]);
    expect(first.headers.get("X-App-Cache")).toBe("miss");
    expect(second.headers.get("X-App-Cache")).toBe("hit");
    expect(second.headers.get("Cache-Control")).toBe("public, max-age=0");
    expect(second.headers.get("Cloudflare-CDN-Cache-Control")).toBe(
      "max-age=60"
    );
    expect(await second.text()).toBe(await first.text());
  });

  it("trata como privado o que não pediu cache", async () => {
    const { data, store } = memory();

    const response = await serve(get("/pt"), page(), store, "p:");

    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(data.size).toBe(0);
  });

  it.each([
    ["com cookie", page({ ...EDGE, "Set-Cookie": "a=1" }), "GET"],
    ["com erro", page(EDGE, 500), "GET"],
    ["de um POST", page(EDGE), "POST"],
  ])("não compartilha resposta %s", async (_, render, method) => {
    const { data, store } = memory();

    const response = await serve(get("/pt", method), render, store, "p:");

    expect(response.headers.get("Cloudflare-CDN-Cache-Control")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(data.size).toBe(0);
  });

  it("não guarda endereço com parâmetros nem o HEAD", async () => {
    const { data, store } = memory();

    await serve(get("/pt?utm=x"), page(EDGE), store, "p:");
    await serve(get("/pt", "HEAD"), page(EDGE), store, "p:");

    expect(data.size).toBe(0);
  });

  it("mantém o cabeçalho que a rota escolheu", async () => {
    const render = page({ "Cache-Control": "public, max-age=600" });

    const response = await serve(get("/cv/a.pdf"), render, null, "p:");

    expect(response.headers.get("Cache-Control")).toBe("public, max-age=600");
  });

  it("renderiza quando o Redis falha", async () => {
    const broken: EntryStore = {
      get: () => Promise.reject(new Error("fora")),
      set: () => Promise.reject(new Error("fora")),
    };

    const response = await serve(get("/pt"), page(EDGE), broken, "p:");

    expect(await response.text()).toBe("<p>oi</p>");
  });

  it("devolve a própria resposta privada, com os cookies da rota", async () => {
    const original = new Response("{}");

    const response = await serve(
      get("/api/consent", "POST"),
      () => Promise.resolve(original),
      null,
      "p:"
    );

    expect(response).toBe(original);
  });

  it("não compartilha página que gravou cookie pelo Astro", async () => {
    const { data, store } = memory();
    const original = new Response("<p>oi</p>", { headers: EDGE });
    Reflect.set(original, Symbol.for("astro.cookies"), {
      headers: () => ["a=1"].values(),
    });

    await serve(get("/pt"), () => Promise.resolve(original), store, "p:");

    expect(data.size).toBe(0);
  });
});
