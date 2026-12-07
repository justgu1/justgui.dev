import { describe, expect, it } from "vitest";
import {
  isValidEmail,
  normalizeEmail,
  normalizeMessage,
  normalizeName,
} from "./normalize";

describe("normalizeName", () => {
  it.each([
    ["  maria   da silva ", "Maria da Silva"],
    ["JOÃO O'BRIEN-SOUZA", "João O'Brien-Souza"],
    ["Ronald McDonald", "Ronald McDonald"],
    ["J.R.R. Tolkien", "J.R.R. Tolkien"],
    ["M.Silva", "M. Silva"],
    ["李雷", "李雷"],
  ])("formats %j", (raw, expected) => {
    expect(normalizeName(raw)).toBe(expected);
  });

  it("removes line breaks, invisible characters and markup signs", () => {
    expect(normalizeName("Ana\r\nBcc‮ <b>")).toBe("Ana Bcc b");
  });

  it.each([
    "veja http://exemplo.com/oferta",
    "www.exemplo.com.br",
    "fale@exemplo.com",
  ])("does not leave a clickable address in %j", (raw) => {
    expect(normalizeName(raw)).not.toMatch(/:\/\/|@|\w\.\w{2}/);
  });
});

describe("normalizeMessage", () => {
  it("keeps line breaks and drops control characters", () => {
    expect(normalizeMessage(" olá\r\nmundo\u0000‮ ")).toBe("olá\nmundo");
  });
});

describe("email", () => {
  it("lowercases only the domain", () => {
    expect(normalizeEmail(" Ana.B@Exemplo.COM ")).toBe("Ana.B@exemplo.com");
  });

  it.each([
    "hello@example.com",
    "o'brien+site@mail.example.co.uk",
    "joão@exemplo.com.br",
  ])("accepts %j", (value) => {
    expect(isValidEmail(value)).toBe(true);
  });

  it.each([
    "not-an-email",
    "a,b@example.com",
    "a;b@example.com",
    '"a"@example.com',
    "<a@example.com>",
    "a@b@example.com",
    ".a@example.com",
    "a..b@example.com",
    "a@example",
    "a@-example.com",
    "a@example.c",
  ])("rejects %j", (value) => {
    expect(isValidEmail(value)).toBe(false);
  });
});
