import type { APIRoute } from "astro";
import { buildSitemapIndexXml, XML_HEADERS } from "../server/sitemap";

// gerado a cada pedido: o endereço vem da configuração do ambiente
export const prerender = false;

export const GET: APIRoute = () => {
  return new Response(buildSitemapIndexXml(), {
    headers: XML_HEADERS,
  });
};
