import type { APIContext, APIRoute } from "astro";
import { hashIp } from "../db/ipHash";
import { getLimiter } from "./limiter";
import type { Rule } from "./types";

export type LimitedRoute = APIRoute & { rateLimit: Rule };

type Body = (context: APIContext) => Record<string, string>;

/** A borda informa o IP do visitante; sem ela, vale o da conexão. */
function visitorKey(context: APIContext): string {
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
