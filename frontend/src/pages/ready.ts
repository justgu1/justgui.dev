import type { APIRoute } from "astro";
import { deliverPending, startDelivery } from "../server/contact/delivery";
import { getLimiter } from "../server/rateLimit/limiter";

export const prerender = false;

/**
 * Usada pela plataforma na subida: carrega o formulário antes do primeiro
 * visitante e liga a fila de envio.
 */
export const GET: APIRoute = async () => {
  await import("./api/contact");
  getLimiter();
  startDelivery();
  void deliverPending();
  return new Response("ok", { headers: { "Cache-Control": "no-store" } });
};
