import { beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn();
const save = vi.fn(async () => 1);
const queue = vi.fn(async () => undefined);

vi.mock("../mail/config", () => ({ isMailConfigured: () => true }));
vi.mock("../mail/sendContactEmail", () => ({ sendContactEmail: send }));
vi.mock("../db/repositories/contact", () => ({
  createContactSubmission: save,
}));
vi.mock("./delivery", () => ({
  deliverPending: queue,
  startDelivery: vi.fn(),
}));

const { POST } = await import("../../pages/api/contact");

const valid = { name: "ana", email: "ana@Example.com", message: "Olá" };

function post(body: unknown) {
  const request = new Request("http://localhost/api/contact", {
    method: "POST",
    headers: { "cf-connecting-ip": `test-${Math.random()}` },
    body: JSON.stringify(body),
  });
  return POST({ request, locals: {}, clientAddress: "127.0.0.1" } as never);
}

describe("POST /api/contact", () => {
  beforeEach(() => {
    send.mockClear();
    save.mockClear();
    queue.mockClear();
  });

  it("queues the normalized fields and answers before sending", async () => {
    const response = await post({ ...valid, hp_ref: "" });
    expect(response.status).toBe(200);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Ana", email: "ana@example.com" })
    );
    expect(queue).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
  });

  it("sends right away when the database is down", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    save.mockRejectedValueOnce(new Error("down"));
    expect((await post(valid)).status).toBe(200);
    expect(send).toHaveBeenCalledOnce();

    save.mockRejectedValueOnce(new Error("down"));
    send.mockRejectedValueOnce(new Error("smtp"));
    expect((await post(valid)).status).toBe(500);
    log.mockRestore();
  });

  it("answers success but drops a submission that filled the trap", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await post({ ...valid, hp_ref: "x" });
    expect(response.status).toBe(200);
    expect(save).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
