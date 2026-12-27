import { and, desc, eq, inArray, lt, lte, sql } from "drizzle-orm";
import { localDateKey } from "../daily";
import { db } from "../db";
import {
  playAnswers,
  playMastery,
  playRounds,
  type PlayAnswer,
  type PlayItem,
  type PlayRound,
} from "../db/schema";
import { correctOption, dealItem, getPool, pickQuestions, type Pool } from "./guess";
import {
  badgesFor,
  HINTS_PER_ROUND,
  levelFor,
  pointsFor,
  review,
  STAR_BONUS,
  starsFor,
  STRONG_BOX,
} from "./rules";

/**
 * Same rule as lib/queries.ts: every function takes `userId`. Nothing here infers it.
 * "Today" is the server's local date, as in lib/daily.ts.
 */

const MODE = "guess";

export async function getOpenRound(userId: string): Promise<PlayRound | null> {
  const [row] = await db
    .select()
    .from(playRounds)
    .where(
      and(
        eq(playRounds.userId, userId),
        eq(playRounds.mode, MODE),
        eq(playRounds.status, "in_progress"),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Continues the unfinished round if there is one, otherwise deals a new one. */
export async function startGuessRound(
  userId: string,
  today = localDateKey(),
  rand: () => number = Math.random,
): Promise<string> {
  const open = await getOpenRound(userId);
  if (open) return open.id;

  const [pool, mastery] = await Promise.all([
    getPool(),
    db.select().from(playMastery).where(eq(playMastery.userId, userId)),
  ]);
  const items = pickQuestions(pool, mastery, today, rand).map((q) => dealItem(pool, q, rand));

  const [created] = await db
    .insert(playRounds)
    .values({ userId, mode: MODE, items })
    .onConflictDoNothing()
    .returning({ id: playRounds.id });
  if (created) return created.id;

  // Another tab dealt a round in between. Use that one.
  const raced = await getOpenRound(userId);
  if (!raced) throw new Error("Could not start a round");
  return raced.id;
}

export async function getRound(userId: string, roundId: string) {
  const [round] = await db
    .select()
    .from(playRounds)
    .where(and(eq(playRounds.id, roundId), eq(playRounds.userId, userId)))
    .limit(1);
  if (!round) return null;
  const answers = await db
    .select()
    .from(playAnswers)
    .where(eq(playAnswers.roundId, roundId))
    .orderBy(playAnswers.attempt, playAnswers.itemIndex);
  return { round, answers };
}

export type Step = { itemIndex: number; attempt: number; position: number; total: number };

/**
 * What to ask now. Each question once, then each missed one a second time. Derived from the
 * answers alone, so closing the browser cannot lose or repeat a question.
 */
export function currentStep(
  items: PlayItem[],
  answers: Pick<PlayAnswer, "itemIndex" | "attempt" | "isCorrect">[],
): Step | null {
  const done = new Set(answers.map((a) => `${a.itemIndex}/${a.attempt}`));
  const missed = answers.filter((a) => a.attempt === 1 && !a.isCorrect).map((a) => a.itemIndex);
  const queue = [
    ...items.map((_, itemIndex) => ({ itemIndex, attempt: 1 })),
    ...missed.sort((a, b) => a - b).map((itemIndex) => ({ itemIndex, attempt: 2 })),
  ];
  const at = queue.findIndex((q) => !done.has(`${q.itemIndex}/${q.attempt}`));
  return at === -1 ? null : { ...queue[at], position: at + 1, total: queue.length };
}

/* ------------------------------------------------------------ to the client */

export type OptionView = { label: string; arabic: boolean; removed: boolean };

/** A question as the browser sees it: no reference and no answer. */
export type QuestionView = {
  itemIndex: number;
  attempt: number;
  position: number;
  total: number;
  type: PlayItem["type"];
  arabic: string;
  options: OptionView[];
  hintsLeft: number;
};

export function viewStep(pool: Pool, round: PlayRound, answers: PlayAnswer[]): QuestionView | null {
  const step = currentStep(round.items, answers);
  if (!step) return null;
  const item = round.items[step.itemIndex];
  return {
    ...step,
    type: item.type,
    arabic: pool.ayahs.get(item.key)!.text,
    options: item.options.map((o, i) => ({
      label:
        item.type === "surah"
          ? pool.surahs.get(Number(o))!.transliteration
          : pool.ayahs.get(o)!.text,
      arabic: item.type === "next_ayah",
      // The retry is a fresh attempt: earlier hints do not carry over to it.
      removed: step.attempt === 1 && item.removed.includes(i),
    })),
    hintsLeft: HINTS_PER_ROUND - round.hintsUsed,
  };
}

export type Reveal = {
  isCorrect: boolean;
  correctIndex: number;
  points: number;
  combo: number;
  reference: string;
  arabic: string;
  translation: string;
  /** Where each option comes from, for the "what comes next" question. */
  optionRefs: string[] | null;
};

export type AnswerResult = {
  reveal: Reveal;
  /** Null when that was the last question. */
  next: QuestionView | null;
};

const refLabel = (pool: Pool, key: string) => {
  const [s, a] = key.split(":");
  return `${pool.surahs.get(Number(s))!.transliteration} ${s}:${a}`;
};

/**
 * Grades one answer and moves everything that depends on it, in a single transaction.
 *
 * The row lock plus the step check means a double tap or a second tab cannot answer twice,
 * earn points twice, or answer a question that has not been asked. Returns null when the
 * step is stale — the caller should reload the round.
 */
export async function answerStep(
  userId: string,
  roundId: string,
  at: { itemIndex: number; attempt: number },
  choice: number,
  today = localDateKey(),
): Promise<AnswerResult | null> {
  const pool = await getPool();

  return db.transaction(async (tx) => {
    const [round] = await tx
      .select()
      .from(playRounds)
      .where(and(eq(playRounds.id, roundId), eq(playRounds.userId, userId)))
      .for("update");
    if (!round) throw new Error("Round not found");

    const answers = await tx.select().from(playAnswers).where(eq(playAnswers.roundId, roundId));
    const step = currentStep(round.items, answers);
    if (!step || step.itemIndex !== at.itemIndex || step.attempt !== at.attempt) return null;

    const item = round.items[step.itemIndex];
    const given = item.options[choice];
    const hinted = step.attempt === 1 && item.removed.length > 0;
    if (given === undefined || (hinted && item.removed.includes(choice))) {
      throw new Error("Not an available option");
    }

    const correct = correctOption(pool, item);
    const isCorrect = given === correct;

    const [last] = await tx
      .select({ combo: playAnswers.combo })
      .from(playAnswers)
      .innerJoin(playRounds, eq(playRounds.id, playAnswers.roundId))
      .where(eq(playRounds.userId, userId))
      .orderBy(desc(playAnswers.answeredAt))
      .limit(1);
    const combo = isCorrect ? (last?.combo ?? 0) + 1 : 0;
    const points = pointsFor({ isCorrect, attempt: step.attempt, hinted, combo });

    const [saved] = await tx
      .insert(playAnswers)
      .values({
        roundId,
        itemIndex: step.itemIndex,
        attempt: step.attempt,
        itemType: item.type,
        itemKey: item.key,
        given,
        isCorrect,
        combo,
        points,
      })
      .returning();

    // Only an unaided first attempt says anything about memory. A hinted one counts as a
    // miss for scheduling, so the question comes back soon.
    if (step.attempt === 1) {
      const remembered = isCorrect && !hinted;
      const where = and(
        eq(playMastery.userId, userId),
        eq(playMastery.itemType, item.type),
        eq(playMastery.itemKey, item.key),
      );
      const [prev] = await tx.select().from(playMastery).where(where);
      const next = review(prev ?? null, remembered, today);
      if (prev) {
        await tx
          .update(playMastery)
          .set({
            ...next,
            timesSeen: prev.timesSeen + 1,
            timesWrong: prev.timesWrong + (isCorrect ? 0 : 1),
            lastSeenAt: new Date(),
          })
          .where(where);
      } else {
        await tx.insert(playMastery).values({
          userId,
          itemType: item.type,
          itemKey: item.key,
          ...next,
          timesWrong: isCorrect ? 0 : 1,
        });
      }
    }

    const all = [...answers, saved];
    const nextView = viewStep(pool, round, all);
    if (!nextView) {
      const mistakes = all.filter((a) => a.attempt === 1 && !a.isCorrect).length;
      const stars = starsFor(mistakes, round.hintsUsed);
      await tx
        .update(playRounds)
        .set({ status: "completed", stars, bonus: STAR_BONUS[stars], finishedAt: new Date() })
        .where(eq(playRounds.id, roundId));
    }

    const shown = item.type === "surah" ? item.key : correct;
    const verse = pool.ayahs.get(shown)!;
    return {
      reveal: {
        isCorrect,
        correctIndex: item.options.indexOf(correct),
        points,
        combo,
        reference: refLabel(pool, shown),
        arabic: verse.text,
        translation: verse.id,
        optionRefs: item.type === "next_ayah" ? item.options.map((o) => refLabel(pool, o)) : null,
      },
      next: nextView,
    };
  });
}

/** Removes two wrong options from the current question. Returns the removed indexes. */
export async function hintStep(
  userId: string,
  roundId: string,
  itemIndex: number,
  rand: () => number = Math.random,
): Promise<number[] | null> {
  const pool = await getPool();
  return db.transaction(async (tx) => {
    const [round] = await tx
      .select()
      .from(playRounds)
      .where(and(eq(playRounds.id, roundId), eq(playRounds.userId, userId)))
      .for("update");
    if (!round) throw new Error("Round not found");
    const answers = await tx.select().from(playAnswers).where(eq(playAnswers.roundId, roundId));
    const step = currentStep(round.items, answers);
    if (!step || step.itemIndex !== itemIndex || step.attempt !== 1) return null;

    const item = round.items[itemIndex];
    if (item.removed.length) return item.removed;
    if (round.hintsUsed >= HINTS_PER_ROUND) return null;

    const correct = correctOption(pool, item);
    const wrong = item.options.flatMap((o, i) => (o === correct ? [] : [i]));
    wrong.splice(Math.floor(rand() * wrong.length), 1);
    const items = round.items.map((it, i) => (i === itemIndex ? { ...it, removed: wrong } : it));
    await tx
      .update(playRounds)
      .set({ items, hintsUsed: round.hintsUsed + 1 })
      .where(eq(playRounds.id, roundId));
    return wrong;
  });
}

/* ------------------------------------------------------------- progress */

export async function getProgress(userId: string, today = localDateKey()) {
  const pool = await getPool();
  const [rounds, [answers], mastery] = await Promise.all([
    db
      .select({
        stars: playRounds.stars,
        bonus: playRounds.bonus,
        finishedAt: playRounds.finishedAt,
      })
      .from(playRounds)
      .where(and(eq(playRounds.userId, userId), eq(playRounds.status, "completed"))),
    db
      .select({
        points: sql<number>`coalesce(sum(${playAnswers.points}), 0)::int`,
        bestCombo: sql<number>`coalesce(max(${playAnswers.combo}), 0)::int`,
        correct: sql<number>`count(*) filter (where ${playAnswers.isCorrect} and ${playAnswers.attempt} = 1)::int`,
      })
      .from(playAnswers)
      .innerJoin(playRounds, eq(playRounds.id, playAnswers.roundId))
      .where(eq(playRounds.userId, userId)),
    db.select().from(playMastery).where(eq(playMastery.userId, userId)),
  ]);

  const days = rounds.map((r) => localDateKey(r.finishedAt!));
  const daysThisMonth = new Set(days.filter((d) => d.slice(0, 7) === today.slice(0, 7))).size;

  const boxes = new Map(mastery.map((m) => [`${m.itemType}|${m.itemKey}`, m.box]));
  const map = new Map<number, { total: number; known: number; strong: number }>();
  for (const q of pool.questions) {
    const surah = Number(q.key.split(":")[0]);
    const row = map.get(surah) ?? { total: 0, known: 0, strong: 0 };
    const box = boxes.get(`${q.type}|${q.key}`) ?? 0;
    row.total++;
    if (box >= 2) row.known++;
    if (box >= STRONG_BOX) row.strong++;
    map.set(surah, row);
  }
  const surahs = [...map].map(([surah, row]) => ({
    surah,
    name: pool.surahs.get(surah)!.transliteration,
    ...row,
  }));

  const points = answers.points + rounds.reduce((sum, r) => sum + r.bonus, 0);
  return {
    points,
    level: levelFor(points),
    today: days.filter((d) => d === today).length,
    daysThisMonth,
    due: mastery.filter((m) => m.dueOn <= today).length,
    surahs,
    badges: badgesFor({
      rounds: rounds.length,
      perfectRounds: rounds.filter((r) => r.stars === 3).length,
      bestCombo: answers.bestCombo,
      correct: answers.correct,
      recovered: mastery.filter((m) => m.timesWrong > 0 && m.box >= STRONG_BOX).length,
      strongSurahs: surahs.filter((s) => s.strong === s.total).length,
      daysThisMonth,
    }),
  };
}

/** The verses most often mistaken for something else, with what they were mistaken for. */
export async function getMixUps(userId: string, limit = 3) {
  const pool = await getPool();
  const rows = await db
    .select({
      type: playAnswers.itemType,
      key: playAnswers.itemKey,
      given: playAnswers.given,
      n: sql<number>`count(*)::int`,
    })
    .from(playAnswers)
    .innerJoin(playRounds, eq(playRounds.id, playAnswers.roundId))
    .innerJoin(
      playMastery,
      and(
        eq(playMastery.userId, playRounds.userId),
        eq(playMastery.itemType, playAnswers.itemType),
        eq(playMastery.itemKey, playAnswers.itemKey),
      ),
    )
    .where(
      and(
        eq(playRounds.userId, userId),
        eq(playAnswers.isCorrect, false),
        inArray(playAnswers.itemType, ["surah", "next_ayah"]),
        // Once it is strong again it is no longer a mix-up.
        lte(playMastery.box, STRONG_BOX - 1),
      ),
    )
    .groupBy(playAnswers.itemType, playAnswers.itemKey, playAnswers.given)
    .orderBy(desc(sql`count(*)`), desc(sql`max(${playAnswers.answeredAt})`))
    .limit(limit);

  return rows.map((r) => {
    const isSurah = r.type === "surah";
    return {
      arabic: pool.ayahs.get(r.key)!.text,
      reference: refLabel(pool, r.key),
      isSurah,
      given: isSurah ? pool.surahs.get(Number(r.given))!.transliteration : refLabel(pool, r.given),
      times: r.n,
    };
  });
}

/** Everything the result screen shows. Null until the round is finished. */
export async function getResult(userId: string, round: PlayRound, answers: PlayAnswer[]) {
  if (round.status !== "completed" || !round.stars || !round.finishedAt) return null;
  const pool = await getPool();
  const points = answers.reduce((sum, a) => sum + a.points, 0) + round.bonus;

  // Points as they stood when this round ended, so reopening an old result does not
  // announce a level that came later. Only one round is open at a time, so counting whole
  // finished rounds is exact.
  const earlier = await db
    .select({
      bonus: playRounds.bonus,
      points: sql<number>`(select coalesce(sum(a.points), 0) from play_answers a where a.round_id = ${playRounds}.id)::int`,
    })
    .from(playRounds)
    .where(
      and(
        eq(playRounds.userId, userId),
        eq(playRounds.status, "completed"),
        lt(playRounds.finishedAt, round.finishedAt),
      ),
    );
  const before = levelFor(earlier.reduce((sum, r) => sum + r.bonus + r.points, 0));
  const after = levelFor(earlier.reduce((sum, r) => sum + r.bonus + r.points, 0) + points);

  const firsts = answers.filter((a) => a.attempt === 1);
  return {
    stars: round.stars,
    bonus: round.bonus,
    points,
    level: after,
    leveledUp: after.level > before.level,
    correct: firsts.filter((a) => a.isCorrect).length,
    total: round.items.length,
    bestCombo: Math.max(0, ...answers.map((a) => a.combo)),
    hintsUsed: round.hintsUsed,
    missed: firsts
      .filter((a) => !a.isCorrect)
      .map((a) => {
        const verse = pool.ayahs.get(a.itemKey)!;
        return {
          reference: refLabel(pool, a.itemKey),
          arabic: verse.text,
          translation: verse.id,
          nextArabic:
            a.itemType === "next_ayah"
              ? pool.ayahs.get(correctOption(pool, round.items[a.itemIndex]))!.text
              : null,
        };
      }),
  };
}
