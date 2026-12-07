import type { APIRoute } from "astro";
import type { SupportedLang } from "../../config/seo";
import { isMailConfigured } from "../../server/mail/config";
import { sendContactEmail } from "../../server/mail/sendContactEmail";
import {
  contactMessage,
  isTrapped,
  resolveContactLang,
  validateContactPayload,
} from "../../server/contact/contactMessages";
import {
  createContactSubmission,
  markContactFailed,
  markContactSent,
} from "../../server/db/repositories/contact";
import { limited } from "../../server/rateLimit/limited";

// o e-mail já foi ou já falhou: o banco não muda a resposta
async function updateStatus(
  mark: (id: number) => Promise<void>,
  id: number | null
): Promise<void> {
  if (id === null) return;
  try {
    await mark(id);
  } catch (error) {
    console.error("[db] contact status failed:", (error as Error).message);
  }
}

function reply(
  lang: SupportedLang,
  key: Parameters<typeof contactMessage>[1],
  status: number
): Response {
  return new Response(JSON.stringify({ message: contactMessage(lang, key) }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// sem banco o contato ainda é enviado por e-mail
async function saveSubmission(
  input: Parameters<typeof createContactSubmission>[0]
): Promise<number | null> {
  try {
    return await createContactSubmission(input);
  } catch (error) {
    console.error("[db] contact insert failed:", (error as Error).message);
    return null;
  }
}

const handle: APIRoute = async ({ request, locals }) => {
  const lang = resolveContactLang(request.headers.get("x-lang"));
  if (!isMailConfigured()) return reply(lang, "unavailable", 503);

  const body = await readBody(request);
  // responde como sucesso para o robô não aprender a desviar
  if (isTrapped(body)) {
    console.warn("[contact] envio automático descartado");
    return reply(lang, "success", 200);
  }
  const payload = validateContactPayload(body);
  if (!payload) return reply(lang, "validation", 400);

  const submissionId = await saveSubmission({
    visitorId: locals.visitorId ?? null,
    ...payload,
    lang,
  });

  try {
    await sendContactEmail({ ...payload, lang });
    await updateStatus(markContactSent, submissionId);
    return reply(lang, "success", 200);
  } catch {
    await updateStatus(markContactFailed, submissionId);
    return reply(lang, "error", 500);
  }
};

export const POST = limited(
  { name: "contact", max: 3, windowSec: 600 },
  handle,
  ({ request }) => ({
    message: contactMessage(
      resolveContactLang(request.headers.get("x-lang")),
      "tooMany"
    ),
  })
);
