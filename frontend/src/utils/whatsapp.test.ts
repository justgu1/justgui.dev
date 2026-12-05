import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "./whatsapp";

describe("whatsapp utils", () => {
  it("normalizes phone number", () => {
    expect(normalizeWhatsAppNumber("+55 (11) 90000-0000")).toBe(
      "5511900000000"
    );
  });

  it("builds wa.me url with encoded message", () => {
    const url = buildWhatsAppUrl(
      "5511900000000",
      "Olá, entrei em contato através do seu site."
    );
    expect(url).toMatch(/^https:\/\/wa\.me\/5511900000000\?text=/);
    expect(decodeURIComponent(url.split("?text=")[1] ?? "")).toBe(
      "Olá, entrei em contato através do seu site."
    );
  });
});
