import { timingSafeEqual } from "node:crypto";
import type { APIContext, APIRoute } from "astro";
import { hashIp } from "./ipHash";
import { getLimiter } from "./limiter";
import type { Rule } from "./types";

export type LimitedRoute = APIRoute & { rateLimit: Rule };

type Body = (context: APIContext) => Record<string, string>;

/**
 * Visitante simulado pelo k6 (só onde LOAD_TEST_TOKEN existe, ou seja, na homologação): a Cloudflare recusa o
 * cabeçalho cf-connecting-ip vindo de fora e a pipeline sai de um IP só, então o teste manda o segredo em
 * `x-load-test` e um identificador por visitante em `x-load-test-visitor`. Os limites valem para cada simulado.
 */
function simulatedVisitor(context: APIContext): string | undefined {
  const secret = process.env.LOAD_TEST_TOKEN;
  const sent = context.request.headers.get("x-load-test") ?? "";
  const visitor = (
    context.request.headers.get("x-load-test-visitor") ?? ""
  ).slice(0, 64);
  if (!secret || !sent || !visitor) return undefined;
  const a = Buffer.from(secret);
  const b = Buffer.from(sent);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return undefined;
  return `load-test:${visitor}`;
}

/** A borda informa o IP do visitante; sem ela, vale o da conexão. */
function visitorKey(context: APIContext): string {
  const simulated = simulatedVisitor(context);
  if (simulated) return hashIp(simulated);
  const edge = context.request.headers.get("cf-connecting-ip")?.trim();
  return hashIp(edge || context.clientAddress || "unknown");
}

/** Toda rota de API e de download passa por aqui (ver limited.test.ts). */
export function limited(
  rule: Rule,
  handler: APIRoute,
  body: Body = () => ({ error: "too many requests" })
): LimitedRoute {
  const route: APIRoute = async (context) => {
    const verdict = await getLimiter().check(rule, visitorKey(context));
    if (verdict.allowed) return handler(context);
    return new Response(JSON.stringify(body(context)), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(verdict.retryAfterSec),
        "Cache-Control": "no-store",
      },
    });
  };
  return Object.assign(route, { rateLimit: rule });
}
