import { sql } from "drizzle-orm";
import { getDb } from "../client";
import { pageViews } from "../schema";

/** Contagem anônima: nada aqui identifica quem visitou. */
export async function countPageView(input: {
  path: string;
  lang: string;
}): Promise<void> {
  // soma no próprio banco, para cópias simultâneas não perderem contagem
  await getDb()
    .insert(pageViews)
    .values({ day: sql`CURRENT_DATE`, ...input, count: 1 })
    .onConflictDoUpdate({
      target: [pageViews.day, pageViews.path, pageViews.lang],
      set: { count: sql`${pageViews.count} + 1` },
    });
}
