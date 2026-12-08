// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resetDbForTests } from "./client";
import {
  createContactSubmission,
  markContactSent,
} from "./repositories/contact";
import { emptyDatabase, migrate, query } from "./testDb";

describe("banco", () => {
  beforeAll(async () => {
    await emptyDatabase();
    await migrate();
  }, 60_000);

  afterAll(async () => {
    await resetDbForTests();
  });

  it("saves the contact and its status", async () => {
    const id = await createContactSubmission({
      name: "Test",
      email: "test@example.com",
      message: "Hello",
      lang: "en",
    });
    await markContactSent(id);

    expect(
      await query("SELECT status, visitor_id FROM contact_submissions")
    ).toEqual([{ status: "sent", visitor_id: null }]);
  });
});
