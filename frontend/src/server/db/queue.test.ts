// @vitest-environment node
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { resetDbForTests } from "./client";
import {
  claimNextContact,
  createContactSubmission,
  pendingContacts,
} from "./repositories/contact";
import { emptyDatabase, migrate, query } from "./testDb";

const send = vi.fn(async () => undefined);
vi.mock("../mail/sendContactEmail", () => ({ sendContactEmail: send }));

const { deliverPending, RETRY_SECONDS } = await import("../contact/delivery");

const contact = {
  name: "Test",
  email: "test@example.com",
  message: "Hello",
  lang: "en",
};

const rows = () =>
  query<{ status: string; attempts: number; sent: boolean }>(
    "SELECT status, attempts, sent_at IS NOT NULL AS sent FROM contact_submissions ORDER BY id"
  );
const expire = () =>
  query("UPDATE contact_submissions SET next_attempt_at = now()");

describe("fila de contato", () => {
  beforeAll(async () => {
    await emptyDatabase();
    await migrate();
  }, 60_000);

  beforeEach(async () => {
    await query("DELETE FROM contact_submissions");
    send.mockReset();
  });

  afterAll(async () => {
    await resetDbForTests();
  });

  it("gives each contact to only one of two copies", async () => {
    await createContactSubmission(contact);
    const claims = await Promise.all([
      claimNextContact(60),
      claimNextContact(60),
    ]);
    expect(claims.filter(Boolean)).toHaveLength(1);
  });

  it("sends and marks as sent", async () => {
    await createContactSubmission(contact);
    await deliverPending();
    expect(send).toHaveBeenCalledOnce();
    expect(await rows()).toEqual([{ status: "sent", attempts: 1, sent: true }]);
    expect((await pendingContacts()).count).toBe(0);
  });

  it("waits to retry and gives up after the last attempt", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockRejectedValue(new Error("smtp"));
    await createContactSubmission(contact);

    await deliverPending();
    await deliverPending();
    expect(send).toHaveBeenCalledOnce();
    expect((await pendingContacts()).count).toBe(1);

    for (let i = 0; i < RETRY_SECONDS.length; i += 1) {
      await expire();
      await deliverPending();
    }
    expect(await rows()).toEqual([
      {
        status: "failed",
        attempts: RETRY_SECONDS.length + 1,
        sent: false,
      },
    ]);
    log.mockRestore();
  });

  it("leaves alone what was pending before the queue", async () => {
    await query(
      "INSERT INTO contact_submissions (name, email, message, lang) VALUES ('a', 'a@example.com', 'm', 'en')"
    );
    await deliverPending();
    expect(send).not.toHaveBeenCalled();
    expect((await pendingContacts()).count).toBe(0);
  });
});
