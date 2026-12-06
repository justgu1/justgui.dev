import { eq } from "drizzle-orm";
import { getDb } from "../client";
import { consentEvents, visitors, visits } from "../schema";

export async function hasConsent(visitorId: string): Promise<boolean> {
  const found = await getDb()
    .select({ id: consentEvents.id })
    .from(consentEvents)
    .where(eq(consentEvents.visitorId, visitorId))
    .limit(1);
  return found.length > 0;
}

export async function ensureVisitor(input: {
  visitorId: string;
  ipHash: string;
  userAgent: string | null;
  acceptLanguage: string | null;
  path: string;
  lang: string | null;
  /** chamadas de API garantem o visitante, mas não contam como visita */
  skipVisit?: boolean;
}): Promise<{ isNew: boolean }> {
  const db = getDb();
  // inserção única: duas requisições simultâneas não colidem
  const created = await db
    .insert(visitors)
    .values({
      id: input.visitorId,
      ipHash: input.ipHash,
      userAgent: input.userAgent,
      acceptLanguage: input.acceptLanguage,
      firstPath: input.path,
    })
    .onConflictDoNothing()
    .returning({ id: visitors.id });
  if (!input.skipVisit) {
    await db.insert(visits).values({
      visitorId: input.visitorId,
      path: input.path,
      lang: input.lang,
      ipHash: input.ipHash,
    });
  }
  return { isNew: created.length === 1 };
}
