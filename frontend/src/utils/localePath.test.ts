import { describe, expect, it } from "vitest";
import { pathLang, pathSuffix } from "./localePath";

describe("localePath", () => {
  it("detects path language", () => {
    expect(pathLang("/en")).toBe("en");
    expect(pathLang("/pt/blog")).toBe("pt");
    expect(pathLang("/")).toBe(null);
  });

  it("extracts suffix after language prefix", () => {
    expect(pathSuffix("/en/blog", "en")).toBe("/blog");
    expect(pathSuffix("/en", "en")).toBe("");
  });
});
