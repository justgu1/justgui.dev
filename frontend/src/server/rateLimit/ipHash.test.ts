// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hashIp } from "./ipHash";

describe("hashIp", () => {
  it("não devolve o IP e repete o mesmo código", () => {
    expect(hashIp("192.168.1.1")).toBe(hashIp("192.168.1.1"));
    expect(hashIp("192.168.1.1")).not.toContain("192.168");
  });
});
