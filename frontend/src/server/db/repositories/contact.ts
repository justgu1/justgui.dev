import { eq } from "drizzle-orm";
import { getDb } from "../client";
import { contactSubmissions } from "../schema";

export type ContactStatus = "pending" | "sent" | "failed";

export async function createContactSubmission(input: {
  visitorId: string | null;
  name: string;
  email: string;
  message: string;
  lang: string;
}): Promise<number> {
  const [created] = await getDb()
    .insert(contactSubmissions)
    .values(input)
    .returning({ id: contactSubmissions.id });
  if (!created) throw new Error("contact submission was not saved");
  return created.id;
}

async function updateContactStatus(
  id: number,
  status: ContactStatus
): Promise<void> {
  await getDb()
    .update(contactSubmissions)
    .set({ status })
    .where(eq(contactSubmissions.id, id));
}

export async function markContactSent(id: number): Promise<void> {
  await updateContactStatus(id, "sent");
}

export async function markContactFailed(id: number): Promise<void> {
  await updateContactStatus(id, "failed");
}
