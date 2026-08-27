import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { aiFeedback, reflections, rootAnswers, seenAyahs, studySessions } from "./db/schema";

/**
 * Every function here takes `userId` explicitly, even though there is only one user today.
 * That is deliberate: when auth arrives, nothing in this file changes.
 */

export type NewSessionInput = {
  userId: string;
  themeId: string;
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  focusAyah: number;
  isReview: boolean;
  previousThemeId: string | null;
};

export async function createSession(input: NewSessionInput) {
  const [session] = await db.insert(studySessions).values(input).returning();

  // Marked as seen at CREATION, not completion — otherwise re-rolling a theme would
  // keep serving the same passage, and an abandoned session would not count as shown.
  await db
    .insert(seenAyahs)
    .values({
      userId: input.userId,
      surah: input.surah,
      ayah: input.focusAyah,
      timesSeen: 1,
      lastThemeId: input.themeId,
    })
    .onConflictDoUpdate({
      target: [seenAyahs.userId, seenAyahs.surah, seenAyahs.ayah],
      set: {
        timesSeen: sql`${seenAyahs.timesSeen} + 1`,
        lastThemeId: input.themeId,
        lastSeenAt: new Date(),
      },
    });

  return session;
}

export async function getSession(userId: string, sessionId: string) {
  const [session] = await db
    .select()
    .from(studySessions)
    .where(and(eq(studySessions.id, sessionId), eq(studySessions.userId, userId)))
    .limit(1);
  return session ?? null;
}

export async function getSeenForUser(userId: string) {
  return db.select().from(seenAyahs).where(eq(seenAyahs.userId, userId));
}

/**
 * Today's session for one specific passage, if it exists.
 *
 * The daily page is deterministic, so without this a reload or a second tab would spin up
 * a fresh session for the same ayah and orphan the one already in progress.
 */
export async function findTodaysSessionFor(userId: string, surah: number, focusAyah: number) {
  const [row] = await db
    .select()
    .from(studySessions)
    .where(
      and(
        eq(studySessions.userId, userId),
        eq(studySessions.surah, surah),
        eq(studySessions.focusAyah, focusAyah),
        sql`date(${studySessions.startedAt}) = current_date`,
      ),
    )
    .orderBy(desc(studySessions.startedAt))
    .limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------ root answers */

export async function saveRootAnswer(input: {
  sessionId: string;
  wordPosition: number;
  wordForm: string;
  expectedRoot: string;
  userRoot: string;
  isCorrect: boolean;
  userMeaning: string;
}) {
  await db
    .insert(rootAnswers)
    .values(input)
    .onConflictDoUpdate({
      target: [rootAnswers.sessionId, rootAnswers.wordPosition],
      set: {
        userRoot: input.userRoot,
        isCorrect: input.isCorrect,
        userMeaning: input.userMeaning,
        answeredAt: new Date(),
      },
    });
}

export async function getRootAnswers(sessionId: string) {
  return db.select().from(rootAnswers).where(eq(rootAnswers.sessionId, sessionId));
}

/* -------------------------------------------------------------- reflection */

export type ReflectionPatch = Partial<{
  contextNote: string;
  asbabNote: string;
  messageWisdom: string;
  correlation: string;
  application: string;
}>;

export async function saveReflection(sessionId: string, patch: ReflectionPatch) {
  await db
    .insert(reflections)
    .values({ sessionId, ...patch })
    .onConflictDoUpdate({
      target: reflections.sessionId,
      set: { ...patch, updatedAt: new Date() },
    });
}

export async function getReflection(sessionId: string) {
  const [row] = await db
    .select()
    .from(reflections)
    .where(eq(reflections.sessionId, sessionId))
    .limit(1);
  return row ?? null;
}

export async function completeSession(userId: string, sessionId: string) {
  await db
    .update(studySessions)
    .set({ status: "completed", completedAt: new Date() })
    .where(and(eq(studySessions.id, sessionId), eq(studySessions.userId, userId)));
}

/* ------------------------------------------------------------- ai feedback */

export async function saveAiFeedback(sessionId: string, model: string, feedback: unknown) {
  await db.insert(aiFeedback).values({ sessionId, model, feedback });
}

export async function getAiFeedback(sessionId: string) {
  const [row] = await db
    .select()
    .from(aiFeedback)
    .where(eq(aiFeedback.sessionId, sessionId))
    .orderBy(desc(aiFeedback.createdAt))
    .limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------ journal/stats */

export async function listSessions(userId: string, opts: { themeId?: string; limit?: number } = {}) {
  const where = opts.themeId
    ? and(eq(studySessions.userId, userId), eq(studySessions.themeId, opts.themeId))
    : eq(studySessions.userId, userId);

  return db
    .select({
      session: studySessions,
      reflection: reflections,
    })
    .from(studySessions)
    .leftJoin(reflections, eq(reflections.sessionId, studySessions.id))
    .where(where)
    .orderBy(desc(studySessions.startedAt))
    .limit(opts.limit ?? 200);
}

export async function getStats(userId: string) {
  const [totals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      completed: sql<number>`count(*) filter (where ${studySessions.status} = 'completed')::int`,
    })
    .from(studySessions)
    .where(eq(studySessions.userId, userId));

  const perTheme = await db
    .select({
      themeId: studySessions.themeId,
      count: sql<number>`count(*)::int`,
      completed: sql<number>`count(*) filter (where ${studySessions.status} = 'completed')::int`,
      distinctAyahs: sql<number>`count(distinct (${studySessions.surah}, ${studySessions.focusAyah}))::int`,
    })
    .from(studySessions)
    .where(eq(studySessions.userId, userId))
    .groupBy(studySessions.themeId);

  const [roots] = await db
    .select({
      answered: sql<number>`count(*)::int`,
      correct: sql<number>`count(*) filter (where ${rootAnswers.isCorrect})::int`,
    })
    .from(rootAnswers)
    .innerJoin(studySessions, eq(studySessions.id, rootAnswers.sessionId))
    .where(eq(studySessions.userId, userId));

  const missed = await db
    .select({
      root: rootAnswers.expectedRoot,
      misses: sql<number>`count(*)::int`,
    })
    .from(rootAnswers)
    .innerJoin(studySessions, eq(studySessions.id, rootAnswers.sessionId))
    .where(and(eq(studySessions.userId, userId), eq(rootAnswers.isCorrect, false)))
    .groupBy(rootAnswers.expectedRoot)
    .orderBy(desc(sql`count(*)`))
    .limit(12);

  // Distinct days with at least one session — still meaningful without a daily gate.
  const days = await db
    .select({ day: sql<string>`date(${studySessions.startedAt})` })
    .from(studySessions)
    .where(eq(studySessions.userId, userId))
    .groupBy(sql`date(${studySessions.startedAt})`)
    .orderBy(desc(sql`date(${studySessions.startedAt})`));

  return { totals, perTheme, roots, missed, days: days.map((d) => d.day) };
}

/** Consecutive days ending today or yesterday. */
export function computeStreak(days: string[]): number {
  if (!days.length) return 0;
  const set = new Set(days);
  const d = new Date();
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  if (!set.has(iso(d))) {
    d.setDate(d.getDate() - 1);
    if (!set.has(iso(d))) return 0;
  }
  let streak = 0;
  while (set.has(iso(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
