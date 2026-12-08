import { createMemoryStore } from "./memoryStore";
import { createRedisStore } from "./redisStore";
import type { Hit, Rule, Store } from "./types";
import { errorFields, log } from "../telemetry/log";
import { countBlocked } from "../telemetry/signals";

const STORE_TIMEOUT_MS = 500;
const LOG_EVERY_MS = 60_000;

export type Verdict = { allowed: boolean; retryAfterSec: number };

type Block = { route: string; visitor: string; retry_after_s: number };

type Options = {
  shared: Store | null;
  local?: Store;
  timeoutMs?: number;
  log?: (message: string) => void;
  /** Recebe o primeiro bloqueio de cada janela. */
  onBlock?: (block: Block) => void;
};

function withTimeout(hit: Promise<Hit>, ms: number): Promise<Hit> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    hit.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export function createLimiter({
  shared,
  local = createMemoryStore(),
  timeoutMs = STORE_TIMEOUT_MS,
  log: report = (message) => log("error", message),
  onBlock = (block) => log("warn", "ratelimit bloqueado", block),
}: Options) {
  let lastLog = -LOG_EVERY_MS;

  async function count(key: string, windowMs: number): Promise<Hit> {
    if (!shared) return local.hit(key, windowMs);
    try {
      return await withTimeout(shared.hit(key, windowMs), timeoutMs);
    } catch (error) {
      if (Date.now() - lastLog >= LOG_EVERY_MS) {
        lastLog = Date.now();
        const { error_type, error_code } = errorFields(error);
        const reason = error_code ?? error_type;
        report(`ratelimit Redis indisponível, contando em memória: ${reason}`);
      }
      return local.hit(key, windowMs);
    }
  }

  return {
    async check(rule: Rule, visitor: string): Promise<Verdict> {
      const hit = await count(`${rule.name}:${visitor}`, rule.windowSec * 1000);
      const retryAfterSec = Math.max(Math.ceil(hit.resetMs / 1000), 1);
      if (hit.count > rule.max) countBlocked(rule.name);
      // só o primeiro, para um ataque não encher o log
      if (hit.count === rule.max + 1) {
        onBlock({
          route: rule.name,
          visitor: visitor.slice(0, 8),
          retry_after_s: retryAfterSec,
        });
      }
      return { allowed: hit.count <= rule.max, retryAfterSec };
    },
  };
}

let instance: ReturnType<typeof createLimiter> | null = null;

export function getLimiter() {
  if (instance) return instance;
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    log("error", "ratelimit sem REDIS_URL: contando só em memória");
  }
  const prefix = process.env.REDIS_PREFIX?.trim() ?? "";
  instance = createLimiter({
    shared: url ? createRedisStore(url, prefix) : null,
  });
  return instance;
}
