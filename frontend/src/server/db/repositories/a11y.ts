import { sql } from "drizzle-orm";
import { getDb } from "../client";
import { a11yPreferences } from "../schema";

export async function saveA11yPreferences(input: {
  visitorId: string;
  prefsJson: string;
}): Promise<void> {
  await getDb()
    .insert(a11yPreferences)
    .values(input)
    .onConflictDoUpdate({
      target: a11yPreferences.visitorId,
      set: { prefsJson: input.prefsJson, updatedAt: sql`now()` },
    });
}
