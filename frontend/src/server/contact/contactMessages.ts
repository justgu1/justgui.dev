import type { SupportedLang } from "../../config/seo";
import {
  isValidEmail,
  normalizeEmail,
  normalizeMessage,
  normalizeName,
} from "./normalize";

export const CONTACT_NAME_MAX = 128;
export const CONTACT_EMAIL_MAX = 128;
export const CONTACT_MESSAGE_MAX = 512;

const messages = {
  en: {
    success: "Thanks! Your message was sent successfully.",
    error: "Could not send your message. Try again later.",
    validation: "Please fill in all fields with valid information.",
    unavailable: "Contact form is temporarily unavailable.",
    tooMany: "Too many attempts. Please try again in a few minutes.",
  },
  pt: {
    success: "Obrigado! Sua mensagem foi enviada com sucesso.",
    error: "Não foi possível enviar sua mensagem. Tente novamente mais tarde.",
    validation: "Preencha todos os campos com informações válidas.",
    unavailable: "O formulário de contato está temporariamente indisponível.",
    tooMany: "Muitas tentativas. Tente novamente em alguns minutos.",
  },
  es: {
    success: "¡Gracias! Tu mensaje se envió correctamente.",
    error: "No se pudo enviar tu mensaje. Inténtalo de nuevo más tarde.",
    validation: "Completa todos los campos con información válida.",
    unavailable: "El formulario de contacto no está disponible temporalmente.",
    tooMany: "Demasiados intentos. Inténtalo de nuevo en unos minutos.",
  },
} as const;

export function resolveContactLang(header: string | null): SupportedLang {
  if (header === "pt" || header === "es") {
    return header;
  }
  return "en";
}

export function contactMessage(
  lang: SupportedLang,
  key: keyof (typeof messages)["en"]
): string {
  return messages[lang][key];
}

const fieldLimits = {
  name: CONTACT_NAME_MAX,
  email: CONTACT_EMAIL_MAX,
  message: CONTACT_MESSAGE_MAX,
};

/** Campo invisível do formulário: gente não preenche. */
export const CONTACT_TRAP_FIELD = "hp_ref";

export function isTrapped(body: unknown): boolean {
  const value = (body as Record<string, unknown> | null)?.[CONTACT_TRAP_FIELD];
  return Boolean(value);
}

export function validateContactPayload(body: unknown): {
  name: string;
  email: string;
  message: string;
} | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const record = body as Record<string, unknown>;
  const read = (key: keyof typeof fieldLimits) =>
    String(record[key] ?? "").trim();
  const keys = ["name", "email", "message"] as const;
  if (keys.some((key) => read(key).length > fieldLimits[key])) return null;

  const fields = {
    // o tratamento pode acrescentar espaços ao nome
    name: normalizeName(read("name")).slice(0, CONTACT_NAME_MAX),
    email: normalizeEmail(read("email")),
    message: normalizeMessage(read("message")),
  };
  const filled = keys.every((key) => fields[key] !== "");

  return filled && isValidEmail(fields.email) ? fields : null;
}
