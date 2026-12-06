import { describe, expect, it } from "vitest";
import { ENV, IS_PRODUCTION, usesSecureCookies } from "./env";

describe("env", () => {
  it("exposes required public env vars", () => {
    expect(ENV.SITE_URL).toBe("http://localhost:4321");
    expect(ENV.APP_ENV).toBe("local");
  });

  it("IS_PRODUCTION is false in test env", () => {
    expect(IS_PRODUCTION).toBe(false);
  });

  it("keeps cookies Secure in production except over plain http", () => {
    expect(usesSecureCookies(true, "https://justgui.dev")).toBe(true);
    expect(usesSecureCookies(true, "http://justgui.test")).toBe(false);
    expect(usesSecureCookies(false, "https://justgui.dev")).toBe(false);
  });

  it("keeps cookies Secure in homologation, which is served over https", () => {
    expect(usesSecureCookies(true, "https://homolog.justgui.dev")).toBe(true);
  });
});
