import type { APIRoute } from "astro";
import { ENV } from "../config/env";
import { buildRobotsTxt } from "../server/robots";

// gerado a cada pedido: o endereço vem da configuração do ambiente, não do build
export const prerender = false;

export const GET: APIRoute = () =>
  new Response(buildRobotsTxt(ENV.APP_ENV, ENV.SITE_URL), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
