import type { APIRoute } from "astro";
import { isMailConfigured } from "../../server/mail/config";
import { sendContactEmail } from "../../server/mail/sendContactEmail";
import {
  contactMessage,
  resolveContactLang,
  validateContactPayload,
} from "../../server/contact/contactMessages";
import {
  createContactSubmission,
  markContactFailed,
  markContactSent,
} from "../../server/db/repositories/contact";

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

export const POST: APIRoute = async ({ request, locals }) => {
  const lang = resolveContactLang(request.headers.get("x-lang"));

  if (!isMailConfigured()) {
    return new Response(
      JSON.stringify({ message: contactMessage(lang, "unavailable") }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ message: contactMessage(lang, "validation") }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const payload = validateContactPayload(body);
  if (!payload) {
    return new Response(
      JSON.stringify({ message: contactMessage(lang, "validation") }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  let submissionId: number | null = null;
  try {
    submissionId = await createContactSubmission({
      visitorId: locals.visitorId ?? null,
      name: payload.name,
      email: payload.email,
      message: payload.message,
      lang,
    });
  } catch (error) {
    console.error("[db] contact insert failed:", (error as Error).message);
  }

  try {
    await sendContactEmail({ ...payload, lang });
    await updateStatus(markContactSent, submissionId);
    return new Response(
      JSON.stringify({ message: contactMessage(lang, "success") }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch {
    await updateStatus(markContactFailed, submissionId);
    return new Response(
      JSON.stringify({ message: contactMessage(lang, "error") }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
