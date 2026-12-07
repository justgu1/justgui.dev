import type { APIRoute } from "astro";
import { saveA11yPreferences } from "../../server/db/repositories/a11y";
import { limited } from "../../server/rateLimit/limited";

const handle: APIRoute = async ({ request, locals }) => {
  // sem consentimento as preferências ficam só no navegador
  const visitorId = locals.visitorId;
  if (!visitorId) {
    return new Response(JSON.stringify({ ok: true, stored: false }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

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
  const prefs = record.prefs;
  if (!prefs || typeof prefs !== "object") {
    return new Response(JSON.stringify({ error: "invalid prefs" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    await saveA11yPreferences({
      visitorId,
      prefsJson: JSON.stringify(prefs),
    });
  } catch (error) {
    console.error("[db] a11y sync failed:", (error as Error).message);
    return new Response(JSON.stringify({ error: "storage failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const POST = limited({ name: "a11y", max: 30, windowSec: 60 }, handle);
