import type { APIRoute } from "astro";
import { SECURE_COOKIES } from "../../config/env";
import { ANALYTICS_CONSENT_COOKIE } from "../../utils/consent";
import { limited } from "../../server/rateLimit/limited";

const WELCOME_COOKIE = "justgui_welcome";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const handle: APIRoute = async ({ request, cookies }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const record = body as Record<string, unknown>;
  const analyticsGranted = record.analyticsGranted === true;

  cookies.set(WELCOME_COOKIE, "1", {
    path: "/",
    maxAge: COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: SECURE_COOKIES,
  });

  if (analyticsGranted) {
    cookies.set(ANALYTICS_CONSENT_COOKIE, "1", {
      path: "/",
      maxAge: COOKIE_MAX_AGE,
      sameSite: "lax",
      secure: SECURE_COOKIES,
    });
  } else {
    cookies.delete(ANALYTICS_CONSENT_COOKIE, { path: "/" });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

// a página é cacheada e não mexe em cookie: o identificador da medição antiga (HttpOnly) é apagado aqui.
// Limite próprio e folgado: roda uma vez por navegador e não pode gastar a cota do aviso.
export const DELETE = limited(
  { name: "consent-legacy", max: 600, windowSec: 60 },
  ({ cookies }) => {
    cookies.delete("justgui_vid", { path: "/" });
    return new Response(null, { status: 204 });
  }
);

export const POST = limited(
  { name: "consent", max: 30, windowSec: 60 },
  handle
);
