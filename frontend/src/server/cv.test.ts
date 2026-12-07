// @vitest-environment node
import { describe, expect, it } from "vitest";
import { findCv } from "./cv";

describe("findCv", () => {
  it("serve o currículo publicado no site", async () => {
    const name = process.env.PUBLIC_CV_URL!.split("/").pop()!;
    const cv = await findCv(name);
    expect(cv?.bytes.byteLength).toBeGreaterThan(1000);
    expect(cv?.etag).toMatch(/^"[0-9a-f]{32}"$/);
  });

  it("não entrega nada fora da pasta", async () => {
    expect(await findCv("../package.json")).toBeUndefined();
    expect(await findCv("outro.pdf")).toBeUndefined();
  });
});
