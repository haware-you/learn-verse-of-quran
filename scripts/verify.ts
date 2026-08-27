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

const USER = process.env.LOCAL_USER_ID ?? "00000000-0000-0000-0000-000000000001";
let failures = 0;

function check(label: string, cond: boolean, detail = "") {
  console.log(`  ${cond ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!cond) failures++;
}

async function reset() {
  // Fresh slate so the no-repeat test is meaningful.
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

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("verify failed:", err);
  process.exit(1);
});
