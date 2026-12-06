import type { APIRoute } from "astro";
import { imageVersion } from "../server/version";

export const prerender = false;

export const GET: APIRoute = () =>
  new Response(JSON.stringify({ commit: imageVersion(process.env) }), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
