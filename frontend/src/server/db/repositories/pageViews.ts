import { getDb } from "../client";

/** Contagem anônima: nada aqui identifica quem visitou. */
export function countPageView(input: { path: string; lang: string }): void {
  getDb()
    .prepare(
      `INSERT INTO page_views (day, path, lang, count)
       VALUES (date('now'), ?, ?, 1)
       ON CONFLICT(day, path, lang) DO UPDATE SET count = count + 1`
    )
    .run(input.path, input.lang);
}
