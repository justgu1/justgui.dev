import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { getDb } from "../client";
import { contactSubmissions as contacts } from "../schema";

export type PendingContact = {
  id: number;
  name: string;
  email: string;
  message: string;
  lang: string;
  attempts: number;
  createdAt: Date;
};

const fromNow = (seconds: number) =>
  sql`now() + make_interval(secs => ${seconds})`;

// linha sem próxima tentativa é de antes da fila e não é reenviada
const queued = and(
  eq(contacts.status, "pending"),
  isNotNull(contacts.nextAttemptAt)
);

export async function createContactSubmission(input: {
  name: string;
  email: string;
  message: string;
  lang: string;
}): Promise<number> {
  const [created] = await getDb()
    .insert(contacts)
    .values({ ...input, nextAttemptAt: sql`now()` })
    .returning({ id: contacts.id });
  if (!created) throw new Error("contact submission was not saved");
  return created.id;
}

/**
 * Reserva o próximo contato vencido. Entre várias cópias só uma o recebe; se ela
 * morrer no meio, ele volta a valer quando a reserva vence.
 */
export async function claimNextContact(
  leaseSeconds: number
): Promise<PendingContact | null> {
  const db = getDb();
  const next = db
    .select({ id: contacts.id })
    .from(contacts)
    .where(and(queued, lte(contacts.nextAttemptAt, sql`now()`)))
    .orderBy(contacts.nextAttemptAt)
    .limit(1)
    .for("update", { skipLocked: true });
  const [claimed] = await db
    .update(contacts)
    .set({
      attempts: sql`${contacts.attempts} + 1`,
      nextAttemptAt: fromNow(leaseSeconds),
    })
    // com "=" a subconsulta roda uma vez só
    .where(eq(contacts.id, sql`(${next})`))
    .returning({
      id: contacts.id,
      name: contacts.name,
      email: contacts.email,
      message: contacts.message,
      lang: contacts.lang,
      attempts: contacts.attempts,
      createdAt: contacts.createdAt,
    });
  return claimed ?? null;
}

export async function markContactSent(id: number): Promise<void> {
  await getDb()
    .update(contacts)
    .set({ status: "sent", sentAt: sql`now()` })
    .where(eq(contacts.id, id));
}

export async function markContactFailed(id: number): Promise<void> {
  await getDb()
    .update(contacts)
    .set({ status: "failed" })
    .where(eq(contacts.id, id));
}

export async function scheduleContactRetry(
  id: number,
  seconds: number
): Promise<void> {
  await getDb()
    .update(contacts)
    .set({ nextAttemptAt: fromNow(seconds) })
    .where(eq(contacts.id, id));
}

export async function pendingContacts(): Promise<{
  count: number;
  oldestSeconds: number;
}> {
  const [row] = await getDb()
    .select({
      count: sql<number>`count(*)::int`,
      oldestSeconds: sql<number>`coalesce(extract(epoch from now() - min(${contacts.createdAt})), 0)::float`,
    })
    .from(contacts)
    .where(queued);
  return row ?? { count: 0, oldestSeconds: 0 };
}
