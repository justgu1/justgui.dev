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
import { errorFields, log } from "../../server/telemetry/log";
import { countContact } from "../../server/telemetry/signals";

// o e-mail já foi ou já falhou: o banco não muda a resposta
async function updateStatus(
  mark: (id: number) => Promise<void>,
  id: number | null
): Promise<void> {
  if (id === null) return;
  try {
    await mark(id);
  } catch (error) {
    log("error", "db contact status failed", errorFields(error));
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
    log("error", "db contact insert failed", errorFields(error));
    return null;
  }
}

async function deliver(
  input: Parameters<typeof sendContactEmail>[0],
  submissionId: number | null
): Promise<boolean> {
  try {
    await sendContactEmail(input);
  } catch (error) {
    log("error", "contact envio falhou", errorFields(error));
    countContact("failed");
    await updateStatus(markContactFailed, submissionId);
    return false;
  }
  countContact("sent");
  await updateStatus(markContactSent, submissionId);
  return true;
}

const handle: APIRoute = async ({ request }) => {
  const lang = resolveContactLang(request.headers.get("x-lang"));
  if (!isMailConfigured()) return reply(lang, "unavailable", 503);

  const body = await readBody(request);
  // responde como sucesso para o robô não aprender a desviar
  if (isTrapped(body)) {
    log("warn", "contact envio automático descartado");
    countContact("discarded");
    return reply(lang, "success", 200);
  }
  const payload = validateContactPayload(body);
  if (!payload) return reply(lang, "validation", 400);

  const submissionId = await saveSubmission({
    ...payload,
    lang,
  });

  const sent = await deliver({ ...payload, lang }, submissionId);
  return sent ? reply(lang, "success", 200) : reply(lang, "error", 500);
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
