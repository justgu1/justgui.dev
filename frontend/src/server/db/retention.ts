import type Database from "better-sqlite3";

export const RETENTION_DAYS = 90;

const NOT_A_LEAD = `NOT EXISTS (
  SELECT 1 FROM contact_submissions c WHERE c.visitor_id = visitors.id
)`;

/**
 * Apaga o histórico com mais de 90 dias de quem não enviou contato.
 * O que está ligado a um contato fica até a pessoa pedir exclusão.
 */
export function purgeExpired(db: Database.Database): void {
  const cutoff = `-${RETENTION_DAYS} days`;
  const expired = `SELECT id FROM visitors
    WHERE ${NOT_A_LEAD}
      AND created_at < datetime('now', @cutoff)
      AND NOT EXISTS (
        SELECT 1 FROM visits v
        WHERE v.visitor_id = visitors.id AND v.created_at >= datetime('now', @cutoff)
      )`;

  db.transaction(() => {
    db.prepare(
      `DELETE FROM visits
       WHERE created_at < datetime('now', @cutoff)
         AND visitor_id IN (SELECT id FROM visitors WHERE ${NOT_A_LEAD})`
    ).run({ cutoff });

    for (const table of ["consent_events", "a11y_preferences"]) {
      db.prepare(`DELETE FROM ${table} WHERE visitor_id IN (${expired})`).run({
        cutoff,
      });
    }
    db.prepare(`DELETE FROM visitors WHERE id IN (${expired})`).run({ cutoff });
  })();
}
