import type { CacheProviderFactory } from "astro";
import { createClient } from "redis";
import { imageVersion } from "../version";
import { serve, type Entry, type EntryStore } from "./htmlCache";

const CONNECT_TIMEOUT_MS = 1000;
const RETRY_MAX_MS = 5000;

/** Sem Redis o site continua: cada pedido é renderizado. */
function redisStore(url: string): EntryStore {
  const client = createClient({
    url,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: CONNECT_TIMEOUT_MS,
      reconnectStrategy: (retries) => Math.min(retries * 200, RETRY_MAX_MS),
    },
  });
  client.on("error", () => undefined);
  client.connect().catch(() => undefined);

  return {
    async get(key) {
      if (!client.isReady) return null;
      const value = await client.get(key);
      return value ? (JSON.parse(value) as Entry) : null;
    },
    async set(key, entry, ttlSec) {
      if (!client.isReady || ttlSec <= 0) return;
      await client.set(key, JSON.stringify(entry), { EX: ttlSec });
    },
  };
}

const factory: CacheProviderFactory = () => {
  const url = process.env.REDIS_URL?.trim();
  const store = url ? redisStore(url) : null;
  // a versão da imagem faz parte da chave: publicar troca o cache sem precisar apagar
  const prefix = `${process.env.REDIS_PREFIX?.trim() ?? ""}html:${imageVersion(process.env)}:`;

  return {
    name: "justgui-redis",
    setHeaders(options) {
      const headers = new Headers();
      if (options.maxAge !== undefined) {
        headers.set("CDN-Cache-Control", `max-age=${options.maxAge}`);
      }
      return headers;
    },
    onRequest({ request, url: requestUrl }, next) {
      return serve(
        { method: request.method, url: requestUrl },
        () => next(),
        store,
        prefix
      );
    },
    async invalidate() {
      // o conteúdo só muda numa publicação, que já troca a chave e limpa a borda
    },
  };
};

export default factory;
