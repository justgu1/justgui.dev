import { createClient } from "redis";
import type { Store } from "./types";

const CONNECT_TIMEOUT_MS = 1000;
const RETRY_MAX_MS = 5000;

export function createRedisStore(url: string, prefix: string) {
  const client = createClient({
    url,
    // sem conexão o comando falha na hora, e a contagem vai para a memória
    disableOfflineQueue: true,
    socket: {
      connectTimeout: CONNECT_TIMEOUT_MS,
      reconnectStrategy: (retries) => Math.min(retries * 200, RETRY_MAX_MS),
    },
  });
  client.on("error", () => {
    // quem registra é o limitador, quando uma contagem falha
  });
  // só a primeira contagem espera a conexão inicial (ou a primeira falha)
  const settled = new Promise<void>((resolve) => {
    client.once("ready", () => resolve());
    client.once("error", () => resolve());
  });
  client.connect().catch(() => undefined);

  const store: Store = {
    async hit(key, windowMs) {
      if (!client.isReady) await settled;
      const full = `${prefix}ratelimit:${key}`;
      // o SET só cria a chave (com prazo) no começo da janela
      const [, count, ttl] = await client
        .multi()
        .set(full, "0", { PX: windowMs, NX: true })
        .incr(full)
        .pTTL(full)
        .exec();
      return { count: Number(count), resetMs: Math.max(Number(ttl), 0) };
    },
  };

  return { ...store, close: () => client.destroy() };
}
