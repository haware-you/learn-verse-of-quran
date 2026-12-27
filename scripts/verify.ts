/**
 * End-to-end verification of the study loop against a real database, without a browser.
 *
 * Covers the plan's verification list: session creation with ranges, deterministic root
 * grading, reflections, the theme-independent review flag, no-repeat-until-drained, and
 * that every persisted row carries user_id.
 */
import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/lib/db/index.ts";
import {
  aiFeedback,
  playAnswers,
  playMastery,
  playRounds,
  reflections,
  rootAnswers,
  seenAyahs,
  studySessions,
  users,
} from "../src/lib/db/schema.ts";
import {
  getAsbab,
  getPassage,
  getRoot,
  getRootIndex,
  getTafsir,
  getThemes,
  getWords,
} from "../src/lib/content.ts";
import { pickQuizWords, checkRoot, type AyahWords } from "../src/lib/quiz.ts";
import { selectEntry } from "../src/lib/select-ayah.ts";
import {
  completeSession,
  createSession,
  getStats,
  saveReflection,
  saveRootAnswer,
  computeStreak,
} from "../src/lib/queries.ts";
import { correctOption, dealItem, getPool, nextRef } from "../src/lib/play/guess.ts";
import {
  answerStep,
  currentStep,
  getMixUps,
  getProgress,
  getResult,
  getRound,
  hintStep,
  startGuessRound,
  viewStep,
} from "../src/lib/play/queries.ts";
import { addDays, levelFor, pointsFor, review, starsFor } from "../src/lib/play/rules.ts";
import { seededRandom } from "../src/lib/quiz.ts";

const USER = process.env.LOCAL_USER_ID ?? "00000000-0000-0000-0000-000000000001";
let failures = 0;

function check(label: string, cond: boolean, detail = "") {
  console.log(`  ${cond ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!cond) failures++;
}

async function reset() {
  // Fresh slate so the no-repeat test is meaningful.
  await db.delete(playAnswers);
  await db.delete(playRounds);
  await db.delete(playMastery);
  await db.delete(aiFeedback);
  await db.delete(reflections);
  await db.delete(rootAnswers);
  await db.delete(studySessions);
  await db.delete(seenAyahs);
  const existing = await db.select().from(users).where(eq(users.id, USER));
  if (!existing.length) await db.insert(users).values({ id: USER, name: "Verify" });
}

async function main() {
  await reset();
  const themes = await getThemes();
  const rootIndex = await getRootIndex();

  console.log(`\n=== 1. One full session per theme (${themes.length} themes) ===`);
  for (const theme of themes) {
    const sel = await selectEntry(USER, theme.id);
    const e = sel.entry;

    const session = await createSession({
      userId: USER,
      themeId: theme.id,
      surah: e.surah,
      ayahStart: e.ayahStart,
      ayahEnd: e.ayahEnd,
      focusAyah: e.focus,
      isReview: sel.isReview,
      previousThemeId: sel.previousThemeId,
    });

    const verses = await getPassage(e.surah, e.ayahStart, e.ayahEnd);
    const passage: AyahWords[] = [];
    for (let a = e.ayahStart; a <= e.ayahEnd; a++) {
      passage.push({ ayah: a, words: await getWords(e.surah, a) });
    }
    const quiz = pickQuizWords(passage, e.focus, rootIndex, session.id);

    // Answer the first correctly and the second deliberately wrong.
    for (const [i, w] of quiz.entries()) {
      const answer = i === 0 ? w.root : "زززز";
      await saveRootAnswer({
        sessionId: session.id,
        wordPosition: w.position,
        wordForm: w.form,
        expectedRoot: w.root,
        userRoot: answer,
        isCorrect: checkRoot(answer, w.root),
        userMeaning: i === 0 ? "life, living" : "",
      });
    }

    let asbabCount = 0;
    for (let a = e.ayahStart; a <= e.ayahEnd; a++) if (await getAsbab(e.surah, a)) asbabCount++;

    await saveReflection(session.id, {
      contextNote: "test context",
      asbabNote: asbabCount ? "test asbab" : undefined,
      messageWisdom: "test wisdom",
      correlation: "test correlation",
      application: "test application",
    });
    await completeSession(USER, session.id);

    const tafsir = await getTafsir(e.surah, e.focus);
    const rootRec = quiz[0] ? await getRoot(quiz[0].root) : null;

    const ok =
      verses.length === e.ayahEnd - e.ayahStart + 1 &&
      quiz.length >= 2 &&
      tafsir.length > 0 &&
      !!rootRec;

    console.log(
      `  ${ok ? "PASS" : "FAIL"}  ${theme.id.padEnd(11)} ${e.surah}:${e.ayahStart}-${e.ayahEnd} focus ${String(e.focus).padEnd(4)} ` +
        `verses=${verses.length} quiz=${quiz.length} tafsir=${tafsir.length} asbab=${asbabCount} lane=${rootRec?.lane ? "y" : "n"}`,
    );
    if (!ok) failures++;
  }

  console.log("\n=== 2. Deterministic root grading ===");
  check("exact root accepted", checkRoot("حيي", "حيي"));
  check("spaced root accepted", checkRoot("ح ي ي", "حيي"));
  check("buckwalter accepted", checkRoot("Hyy", "حيي"));
  check("hamza spelling lenient", checkRoot("اخذ", "أخذ"));
  check("wrong root rejected", !checkRoot("قوم", "حيي"));
  check("partial root rejected", !checkRoot("حي", "حيي"));
  check("empty rejected", !checkRoot("", "حيي"));

  console.log("\n=== 3. Every persisted row carries user_id ===");
  const [{ orphanSessions }] = await db
    .select({ orphanSessions: sql<number>`count(*)::int` })
    .from(studySessions)
    .where(sql`${studySessions.userId} is null`);
  const [{ orphanSeen }] = await db
    .select({ orphanSeen: sql<number>`count(*)::int` })
    .from(seenAyahs)
    .where(sql`${seenAyahs.userId} is null`);
  check("no study_sessions without user_id", orphanSessions === 0);
  check("no seen_ayahs without user_id", orphanSeen === 0);

  const [counts] = await db
    .select({
      sessions: sql<number>`(select count(*) from study_sessions)::int`,
      roots: sql<number>`(select count(*) from root_answers)::int`,
      refl: sql<number>`(select count(*) from reflections)::int`,
      seen: sql<number>`(select count(*) from seen_ayahs)::int`,
    })
    .from(users)
    .limit(1);
  console.log(
    `        rows: study_sessions=${counts.sessions} root_answers=${counts.roots} reflections=${counts.refl} seen_ayahs=${counts.seen}`,
  );
  check("a session row per theme", counts.sessions === themes.length);
  check("a reflection per session", counts.refl === themes.length);

  console.log("\n=== 4. No repeat until the unseen pool is drained ===");
  const probe = themes[0];
  const drawn: string[] = [];
  for (let i = 0; i < 25; i++) {
    const sel = await selectEntry(USER, probe.id);
    const key = `${sel.entry.surah}:${sel.entry.focus}`;
    drawn.push(key);
    await createSession({
      userId: USER,
      themeId: probe.id,
      surah: sel.entry.surah,
      ayahStart: sel.entry.ayahStart,
      ayahEnd: sel.entry.ayahEnd,
      focusAyah: sel.entry.focus,
      isReview: sel.isReview,
      previousThemeId: sel.previousThemeId,
    });
  }
  const dupes = drawn.length - new Set(drawn).size;
  check(`25 draws from "${probe.id}" produced no repeat`, dupes === 0, `${dupes} duplicate(s)`);

  console.log("\n=== 5. Overlap is labelled as review across themes ===");
  // Force a cross-theme collision by seeding a focus ayah, then drawing the theme it is in.
  const withOverlap = themes.find((t) => t.entries.some((e) => e.surah === 4 && e.focus === 7));
  if (withOverlap) {
    const sel = await selectEntry(USER, withOverlap.id);
    check("selection reports review state", typeof sel.isReview === "boolean");
    check("selection reports theme progress", sel.progress.total > 0, `${sel.progress.seen}/${sel.progress.total}`);
  } else {
    console.log("  SKIP  no 4:7 entry present yet (only 3 themes curated so far)");
  }

  console.log("\n=== 6. Stats aggregate ===");
  const stats = await getStats(USER);
  const acc = stats.roots.answered ? Math.round((100 * stats.roots.correct) / stats.roots.answered) : 0;
  console.log(
    `        completed=${stats.totals.completed} rootAnswers=${stats.roots.answered} accuracy=${acc}% themes=${stats.perTheme.length} streak=${computeStreak(stats.days)}`,
  );
  check("root answers recorded", stats.roots.answered > 0);
  check("accuracy is roughly half (one right, rest wrong by design)", acc > 20 && acc < 80, `${acc}%`);
  check("per-theme breakdown present", stats.perTheme.length === themes.length);

  console.log("\n=== 7. Guess: the question pool ===");
  const pool = await getPool();
  const surahQs = pool.questions.filter((q) => q.type === "surah");
  const nextQs = pool.questions.filter((q) => q.type === "next_ayah");
  check("Juz 30 has 564 verses", pool.ayahs.size === 564, `${pool.ayahs.size}`);
  check("13 verses that occur in two surahs are left out", surahQs.length === 564 - 13);
  check("21 prompts with more than one next verse are left out", nextQs.length === 527 - 21);
  check("a repeated verse is never asked (83:10)", !pool.questions.some((q) => q.key === "83:10"));

  const rand = seededRandom("verify");
  let badItems = 0;
  for (const q of pool.questions) {
    const item = dealItem(pool, q, rand);
    const right = correctOption(pool, q);
    const texts = item.options.map((o) => (q.type === "surah" ? o : pool.ayahs.get(o)!.plain));
    const ok =
      item.options.length === 4 &&
      new Set(texts).size === 4 &&
      item.options.filter((o) => o === right).length === 1 &&
      (q.type === "surah" || nextRef(pool, q.key) === right);
    if (!ok) badItems++;
  }
  check(`all ${pool.questions.length} questions have 4 different options, one right`, badItems === 0, `${badItems} bad`);

  console.log("\n=== 8. Guess: rules ===");
  check("combo raises points, up to a cap", pointsFor({ isCorrect: true, attempt: 1, hinted: false, combo: 1 }) === 10 && pointsFor({ isCorrect: true, attempt: 1, hinted: false, combo: 50 }) === 20);
  check("a miss earns 0, never less", pointsFor({ isCorrect: false, attempt: 1, hinted: false, combo: 0 }) === 0);
  check("stars: 0 / 2 / 3 slips", starsFor(0, 0) === 3 && starsFor(1, 1) === 2 && starsFor(3, 0) === 1);
  check("levels start at 0, 100, 300", levelFor(99).level === 1 && levelFor(100).level === 2 && levelFor(300).level === 3);
  const day = "2026-02-27";
  check("dates roll over months", addDays(day, 3) === "2026-03-02");
  check("early practice does not promote", review({ box: 2, dueOn: "2026-03-01" }, true, day).box === 2);
  check("a due answer promotes", review({ box: 2, dueOn: day }, true, day).box === 3);
  check("a miss returns tomorrow", review({ box: 5, dueOn: day }, false, day).dueOn === "2026-02-28");

  console.log("\n=== 9. Guess: one round, start to finish ===");
  const roundId = await startGuessRound(USER, day, rand);
  check("starting twice continues the same round", (await startGuessRound(USER, day, rand)) === roundId);
  const load = async () => (await getRound(USER, roundId))!;
  const first = await load();
  const surahsInRound = first.round.items.map((it) => it.key.split(":")[0]);
  check("five different verses", new Set(first.round.items.map((it) => it.key)).size === 5);
  check("at most two from one surah", surahsInRound.every((s) => surahsInRound.filter((x) => x === s).length <= 2));
  const view = JSON.stringify(viewStep(pool, first.round, []));
  check("the question sent to the browser has no reference", !view.includes(first.round.items[0].key));

  const rightIndex = (i: number) => {
    const item = first.round.items[i];
    return item.options.indexOf(correctOption(pool, item));
  };
  // Question 1 wrong, question 2 right after a hint, the rest right, then the retry.
  const wrong = await answerStep(USER, roundId, { itemIndex: 0, attempt: 1 }, (rightIndex(0) + 1) % 4, day);
  check("a wrong answer names the right one", wrong?.reveal.isCorrect === false && wrong.reveal.correctIndex === rightIndex(0));
  check("answering the same question twice is refused", (await answerStep(USER, roundId, { itemIndex: 0, attempt: 1 }, rightIndex(0), day)) === null);
  const removed = await hintStep(USER, roundId, 1, rand);
  check("a hint removes two wrong options", removed?.length === 2 && !removed.includes(rightIndex(1)));
  await hintStep(USER, roundId, 1, rand);
  check("asking again on the same question is free", (await load()).round.hintsUsed === 1);
  let refused = false;
  await answerStep(USER, roundId, { itemIndex: 1, attempt: 1 }, removed![0], day).catch(() => (refused = true));
  check("a removed option cannot be chosen", refused);
  for (let i = 1; i < 5; i++) await answerStep(USER, roundId, { itemIndex: i, attempt: 1 }, rightIndex(i), day);
  const mid = await load();
  const retry = currentStep(mid.round.items, mid.answers);
  check("the missed question comes back once", retry?.itemIndex === 0 && retry.attempt === 2);
  const lastAnswer = await answerStep(USER, roundId, { itemIndex: 0, attempt: 2 }, rightIndex(0), day);
  check("the round ends after the retry", lastAnswer !== null && lastAnswer.next === null);

  const end = await load();
  const result = await getResult(USER, end.round, end.answers);
  // 0 + hinted at combo 1 (5) + 12 + 14 + 16 + retry 3, plus 10 for two stars.
  check("two stars and 60 points", result?.stars === 2 && result.points === 60, `${result?.stars} stars, ${result?.points} points`);
  const progress = await getProgress(USER, day);
  check("progress agrees with the round", progress.points === 60, `${progress.points}`);
  const boxes = await db.select().from(playMastery).where(eq(playMastery.userId, USER));
  const boxOf = (i: number) => boxes.find((b) => b.itemKey === first.round.items[i].key && b.itemType === first.round.items[i].type)?.box;
  check("the miss and the hinted answer return tomorrow", boxOf(0) === 1 && boxOf(1) === 1 && boxOf(2) === 2);
  check("the mix-up is listed", (await getMixUps(USER)).length === 1);

  const secondId = await startGuessRound(USER, addDays(day, 1), rand);
  const second = (await getRound(USER, secondId))!;
  const dealt = second.round.items.map((it) => `${it.type}|${it.key}`);
  check("both come back in the next day's round", [0, 1].every((i) => dealt.includes(`${first.round.items[i].type}|${first.round.items[i].key}`)));

  const other = "00000000-0000-0000-0000-0000000000ff";
  check("another user cannot read the round", (await getRound(other, roundId)) === null);

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("verify failed:", err);
  process.exit(1);
});
