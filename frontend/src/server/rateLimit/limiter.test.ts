import { afterAll, describe, expect, it } from "vitest";
import { createLimiter } from "./limiter";
import { createMemoryStore } from "./memoryStore";
import { createRedisStore } from "./redisStore";

const rule = { name: "t", max: 2, windowSec: 60 };

describe("limiter em memória", () => {
  it("barra acima do limite e libera na janela seguinte", async () => {
    let now = 0;
    const limiter = createLimiter({
      shared: null,
      local: createMemoryStore(() => now),
    });
    expect((await limiter.check(rule, "a")).allowed).toBe(true);
    expect((await limiter.check(rule, "a")).allowed).toBe(true);
    now = 15_000;
    expect(await limiter.check(rule, "a")).toEqual({
      allowed: false,
      retryAfterSec: 45,
    });
    now = 60_000;
    expect((await limiter.check(rule, "a")).allowed).toBe(true);
  });

  it("conta cada rota e cada visitante separado", async () => {
    const limiter = createLimiter({ shared: null });
    const one = { ...rule, max: 1 };
    expect((await limiter.check(one, "a")).allowed).toBe(true);
    expect((await limiter.check(one, "b")).allowed).toBe(true);
    expect((await limiter.check({ ...one, name: "u" }, "a")).allowed).toBe(
      true
    );
    expect((await limiter.check(one, "a")).allowed).toBe(false);
  });
});

describe("registro de bloqueio", () => {
  it("anota só o primeiro de cada janela, com o visitante encurtado", async () => {
    let now = 0;
    const blocks: string[] = [];
    const limiter = createLimiter({
      shared: null,
      local: createMemoryStore(() => now),
      onBlock: (message) => blocks.push(message),
    });
    const visitor = "0123456789abcdef";
    for (let i = 0; i < 6; i += 1) await limiter.check(rule, visitor);
    expect(blocks).toEqual([
      "[ratelimit] bloqueado rota=t visitante=01234567 espera=60s",
    ]);
    now = 60_000;
    for (let i = 0; i < 3; i += 1) await limiter.check(rule, visitor);
    expect(blocks).toHaveLength(2);
  });
});

describe("Redis fora do ar", () => {
  it.each([
    ["erro", () => Promise.reject(new Error("recusado"))],
    ["demora", () => new Promise<never>(() => undefined)],
  ])("conta em memória e registra uma vez em caso de %s", async (_, hit) => {
    const logs: string[] = [];
    const limiter = createLimiter({
      shared: { hit },
      timeoutMs: 20,
      log: (message) => logs.push(message),
    });
    const one = { ...rule, max: 1 };
    expect((await limiter.check(one, "a")).allowed).toBe(true);
    expect((await limiter.check(one, "a")).allowed).toBe(false);
    expect(logs).toHaveLength(1);
  });

  it("não trava com um endereço sem Redis", async () => {
    const store = createRedisStore("redis://127.0.0.1:1", "t_");
    const limiter = createLimiter({ shared: store, log: () => undefined });
    expect((await limiter.check(rule, "a")).allowed).toBe(true);
    expect((await limiter.check(rule, "a")).allowed).toBe(true);
    expect((await limiter.check(rule, "a")).allowed).toBe(false);
    store.close();
  });
});

const redisUrl = process.env.TEST_REDIS_URL;

describe.skipIf(!redisUrl)("Redis", () => {
  const prefix = `${process.env.TEST_REDIS_PREFIX ?? ""}test_${Date.now()}_`;
  const stores = redisUrl
    ? [createRedisStore(redisUrl, prefix), createRedisStore(redisUrl, prefix)]
    : [];

  afterAll(() => stores.forEach((store) => store.close()));

  it("duas cópias dividem a mesma contagem, com prazo", async () => {
    const [first, second] = stores.map((shared) =>
      createLimiter({
        shared,
        log: (message) => {
          throw new Error(message);
        },
      })
    );
    expect((await first!.check(rule, "a")).allowed).toBe(true);
    expect((await second!.check(rule, "a")).allowed).toBe(true);
    const blocked = await first!.check(rule, "a");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(50);
    expect(blocked.retryAfterSec).toBeLessThanOrEqual(60);
  });
});
