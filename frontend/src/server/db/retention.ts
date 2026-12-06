import { and, eq, gte, inArray, lt, notExists, sql } from "drizzle-orm";
import type { Db } from "./types";
import {
  a11yPreferences,
  consentEvents,
  contactSubmissions,
  visitors,
  visits,
} from "./schema";

export const RETENTION_DAYS = 90;
export const PURGE_LOCK_KEY = 4_820_002;

/**
 * Apaga o histórico com mais de 90 dias de quem não enviou contato.
 * O que está ligado a um contato fica até a pessoa pedir exclusão.
 */
export async function purgeExpired(db: Db): Promise<void> {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

  await db.transaction(async (tx) => {
    // com várias cópias, só uma limpa por vez; a trava cai no fim da transação
    const lock = await tx.execute<{ free: boolean }>(
      sql`SELECT pg_try_advisory_xact_lock(${PURGE_LOCK_KEY}) AS free`
    );
    if (!lock.rows[0]?.free) return;

    const contact = tx
      .select({ one: sql`1` })
      .from(contactSubmissions)
      .where(eq(contactSubmissions.visitorId, visitors.id));
    const recentVisit = tx
      .select({ one: sql`1` })
      .from(visits)
      .where(
        and(eq(visits.visitorId, visitors.id), gte(visits.createdAt, cutoff))
      );
    const notLeads = tx
      .select({ id: visitors.id })
      .from(visitors)
      .where(notExists(contact));
    const expired = tx
      .select({ id: visitors.id })
      .from(visitors)
      .where(
        and(
          notExists(contact),
          lt(visitors.createdAt, cutoff),
          notExists(recentVisit)
        )
      );

    await tx
      .delete(visits)
      .where(
        and(lt(visits.createdAt, cutoff), inArray(visits.visitorId, notLeads))
      );
    await tx
      .delete(consentEvents)
      .where(inArray(consentEvents.visitorId, expired));
    await tx
      .delete(a11yPreferences)
      .where(inArray(a11yPreferences.visitorId, expired));
    await tx.delete(visitors).where(inArray(visitors.id, expired));
  });
}
