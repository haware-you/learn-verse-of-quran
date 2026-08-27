import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Every user-owned table carries `user_id` from day one.
 *
 * This is the whole point of choosing Postgres over a local file: going from personal
 * to community later is "add an auth provider and stop hardcoding the id in
 * src/lib/auth.ts". No schema migration, no data migration, no query rewrite.
 *
 * The study table is deliberately named `study_sessions`, NOT `sessions` — nearly every
 * auth library wants to create its own `sessions` table, and that collision would be
 * discovered at exactly the wrong moment.
 */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studySessions = pgTable(
  "study_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    themeId: text("theme_id").notNull(),

    // A passage, not a single verse. ayahStart === ayahEnd for single-ayah entries.
    surah: integer("surah").notNull(),
    ayahStart: integer("ayah_start").notNull(),
    ayahEnd: integer("ayah_end").notNull(),
    /** The verse the quiz and reflection hang on. Always within [ayahStart, ayahEnd]. */
    focusAyah: integer("focus_ayah").notNull(),

    /** Set when this passage had been studied before, under any theme. */
    isReview: boolean("is_review").notNull().default(false),
    /** Which theme it was last studied under, so a review can be labelled honestly. */
    previousThemeId: text("previous_theme_id"),

    /** in_progress | completed | abandoned */
    status: text("status").notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    index("study_sessions_user_started_idx").on(t.userId, t.startedAt),
    index("study_sessions_user_theme_idx").on(t.userId, t.themeId),
  ],
);

export const rootAnswers = pgTable(
  "root_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => studySessions.id, { onDelete: "cascade" }),
    /** Word position within the focus ayah, 1-based. */
    wordPosition: integer("word_position").notNull(),
    wordForm: text("word_form").notNull(),
    expectedRoot: text("expected_root").notNull(),
    userRoot: text("user_root"),
    /** Deterministic result of the normalised root comparison. */
    isCorrect: boolean("is_correct"),
    userMeaning: text("user_meaning"),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("root_answers_session_word_idx").on(t.sessionId, t.wordPosition)],
);

export const reflections = pgTable(
  "reflections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => studySessions.id, { onDelete: "cascade" })
      .unique(),

    /** Stage 2 — why this word here rather than a synonym. */
    contextNote: text("context_note"),
    /** Stage 3 — the occasion of revelation, when one exists for this passage. */
    asbabNote: text("asbab_note"),

    /** Stage 4 — the three-part re-explanation. */
    messageWisdom: text("message_wisdom"),
    correlation: text("correlation"),
    application: text("application"),

    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

export const aiFeedback = pgTable("ai_feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => studySessions.id, { onDelete: "cascade" }),
  model: text("model").notNull(),
  /** { affirmed[], missed[], followUpQuestion, applicationNote } */
  feedback: jsonb("feedback").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Theme-INDEPENDENT, keyed on the focus ayah. Because themes deliberately overlap,
 * this is what stops 4:2-10 arriving from `muamalah` immediately after it was studied
 * under `family`, and what lets a repeat be labelled as a review rather than served as new.
 */
export const seenAyahs = pgTable(
  "seen_ayahs",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    surah: integer("surah").notNull(),
    ayah: integer("ayah").notNull(),
    timesSeen: integer("times_seen").notNull().default(1),
    lastThemeId: text("last_theme_id").notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.surah, t.ayah] })],
);

export type StudySession = typeof studySessions.$inferSelect;
export type RootAnswer = typeof rootAnswers.$inferSelect;
export type Reflection = typeof reflections.$inferSelect;
export type AiFeedback = typeof aiFeedback.$inferSelect;
export type SeenAyah = typeof seenAyahs.$inferSelect;
