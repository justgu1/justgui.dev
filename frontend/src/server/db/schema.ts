import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const moment = (name: string) =>
  timestamp(name, { withTimezone: true, precision: 3 }).notNull().defaultNow();

// Só contactSubmissions é usada. As outras tabelas e a coluna visitor_id ficam,
// vazias, até a publicação seguinte, para a versão anterior continuar rodando
// (docs/adr/0001).
export const visitors = pgTable("visitors", {
  id: text("id").primaryKey(),
  createdAt: moment("created_at"),
  ipHash: text("ip_hash"),
  userAgent: text("user_agent"),
  acceptLanguage: text("accept_language"),
  firstPath: text("first_path"),
});

const visitorRef = () => text("visitor_id").references(() => visitors.id);

export const visits = pgTable(
  "visits",
  {
    id: serial("id").primaryKey(),
    visitorId: visitorRef().notNull(),
    path: text("path").notNull(),
    lang: text("lang"),
    ipHash: text("ip_hash"),
    createdAt: moment("created_at"),
  },
  (table) => [index("visits_visitor_id_idx").on(table.visitorId)]
);

export const contactSubmissions = pgTable(
  "contact_submissions",
  {
    id: serial("id").primaryKey(),
    visitorId: visitorRef(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    message: text("message").notNull(),
    lang: text("lang").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: moment("created_at"),
  },
  (table) => [index("contact_submissions_visitor_id_idx").on(table.visitorId)]
);

export const consentEvents = pgTable(
  "consent_events",
  {
    id: serial("id").primaryKey(),
    visitorId: visitorRef().notNull(),
    analyticsGranted: boolean("analytics_granted").notNull().default(false),
    adGranted: boolean("ad_granted").notNull().default(false),
    createdAt: moment("created_at"),
  },
  (table) => [index("consent_events_visitor_id_idx").on(table.visitorId)]
);

export const a11yPreferences = pgTable("a11y_preferences", {
  visitorId: visitorRef().primaryKey(),
  prefsJson: text("prefs_json").notNull(),
  updatedAt: moment("updated_at"),
});

export const pageViews = pgTable(
  "page_views",
  {
    day: date("day").notNull(),
    path: text("path").notNull(),
    lang: text("lang").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.path, table.lang] })]
);
