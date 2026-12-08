-- A medição própria saiu do código: apaga o que ela guardou. Os contatos ficam.
-- As tabelas e a coluna visitor_id saem na publicação seguinte.
UPDATE "contact_submissions" SET "visitor_id" = NULL WHERE "visitor_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "a11y_preferences";--> statement-breakpoint
DELETE FROM "consent_events";--> statement-breakpoint
DELETE FROM "visits";--> statement-breakpoint
DELETE FROM "visitors";--> statement-breakpoint
DELETE FROM "page_views";
