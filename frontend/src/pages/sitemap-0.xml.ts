import type { APIRoute } from "astro";
import { buildSitemapUrlsetXml, XML_HEADERS } from "../server/sitemap";

// gerado a cada pedido: o endereço vem da configuração do ambiente
export const prerender = false;

export const GET: APIRoute = () => {
  return new Response(buildSitemapUrlsetXml(), {
    headers: XML_HEADERS,
  });
};
