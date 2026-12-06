import { describe, expect, it } from "vitest";
import { imageVersion } from "./version";

describe("image version", () => {
  it("reports the commit that built the image", () => {
    expect(imageVersion({ GIT_SHA: "abc1234" })).toBe("abc1234");
  });

  it("falls back to dev outside a published image", () => {
    expect(imageVersion({})).toBe("dev");
    expect(imageVersion({ GIT_SHA: " " })).toBe("dev");
  });
});
