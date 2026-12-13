// Cache do HTML público (docs/specs/cache.md): Cloudflare, depois Redis, e só então renderiza.

/** O que não declara a sua classe é privado. */
const PRIVATE = "private, no-store";
const PUBLIC = "public, max-age=0";
// o Astro apaga o `CDN-Cache-Control` da resposta final; este a borda lê e ele não toca
const EDGE_HEADER = "Cloudflare-CDN-Cache-Control";

export type Entry = { body: string; contentType: string; edge: string };

export type EntryStore = {
  get(key: string): Promise<Entry | null>;
  set(key: string, entry: Entry, ttlSec: number): Promise<void>;
};

type Request_ = { method: string; url: URL };

/** Endereço com parâmetros não vai para o Redis: qualquer um encheria a memória. */
function keyFor({ method, url }: Request_, prefix: string): string | null {
  if ((method !== "GET" && method !== "HEAD") || url.search) return null;
  return `${prefix}${url.pathname}`;
}

function maxAge(edge: string): number {
  return Number(/max-age=(\d+)/.exec(edge)?.[1] ?? 0);
}

function publicResponse(entry: Entry, source: "hit" | "miss"): Response {
  return new Response(entry.body, {
    headers: {
      "Content-Type": entry.contentType,
      "Cache-Control": PUBLIC,
      [EDGE_HEADER]: entry.edge,
      "X-App-Cache": source,
    },
  });
}

const isRead = (method: string) => method === "GET" || method === "HEAD";

/**
 * Público é a resposta 200, sem cookie, em que a página pediu cache (`Astro.cache.set`),
 * o que chega aqui como `CDN-Cache-Control`.
 */
function sharedEdge(method: string, response: Response): string | null {
  const ok = response.status === 200 && !response.headers.has("Set-Cookie");
  return isRead(method) && ok
    ? response.headers.get("CDN-Cache-Control")
    : null;
}

function privateResponse(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.delete("CDN-Cache-Control");
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", PRIVATE);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function lookup(
  store: EntryStore | null,
  key: string | null
): Promise<Entry | null> {
  if (!key || !store) return null;
  return store.get(key).catch(() => null);
}

async function remember(
  store: EntryStore | null,
  key: string | null,
  entry: Entry
): Promise<void> {
  // o HEAD não traz corpo: guardá-lo serviria uma página vazia no GET seguinte
  if (!key || !store || !entry.body) return;
  await store.set(key, entry, maxAge(entry.edge)).catch(() => undefined);
}

export async function serve(
  request: Request_,
  render: () => Promise<Response>,
  store: EntryStore | null,
  prefix: string
): Promise<Response> {
  const key = keyFor(request, prefix);
  const cached = await lookup(store, key);
  if (cached) return publicResponse(cached, "hit");

  const response = await render();
  const edge = sharedEdge(request.method, response);
  if (!edge) return privateResponse(response);

  const entry: Entry = {
    body: await response.text(),
    contentType:
      response.headers.get("Content-Type") ?? "text/html; charset=utf-8",
    edge,
  };
  if (request.method === "GET") await remember(store, key, entry);
  return publicResponse(entry, "miss");
}
