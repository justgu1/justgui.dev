import { describe, expect, it } from "vitest";
import { buildRobotsTxt } from "./robots";

describe("robots.txt", () => {
  it("invites crawlers and points to the sitemap of the served address", () => {
    const body = buildRobotsTxt("production", "https://justgui.dev/");
    expect(body).toContain("Allow: /");
    expect(body).toContain("Sitemap: https://justgui.dev/sitemap-index.xml");
  });

  it("does not announce homologation", () => {
    const body = buildRobotsTxt("homolog", "https://homolog.justgui.dev");
    expect(body).toContain("Disallow: /");
    expect(body).not.toContain("Sitemap");
  });

  it("keeps the local environment open for the SEO checks", () => {
    expect(buildRobotsTxt("local", "http://localhost:4321")).toContain(
      "Allow: /"
    );
  });
});
