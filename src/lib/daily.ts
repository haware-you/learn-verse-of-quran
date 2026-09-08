import { getSurahs, getThemes } from "./content";
import { getSeenForUser } from "./queries";
import { seededRandom } from "./quiz";
import type { ThemeIcon } from "./theme-tokens";

/**
 * The passage of the day.
 *
 * DETERMINISTIC, not random-per-visit. The seed is `${userId}:${localDate}`, so the
 * roulette lands on the same ayah every time you open the page that day — reloading,
 * re-spinning, or opening a second tab cannot reroll it. The spin is a reveal animation
 * over an already-decided outcome, which is the only way "the ayah for today" means
 * anything; a free reroll would just be the theme picker with extra steps.
 *
 * `Math.random()` is deliberately not used anywhere in this file. The server component and
 * the server action both call `selectDaily` independently and must agree, and the reel the
 * client animates has to match what the server already decided.
 *
 * The date is the SERVER's local date. Single-user app on one machine, so that is the
 * user's date too; wiring auth later means passing a timezone in here.
 */

export type DailyCandidate = {
  themeId: string;
  themeName: string;
  themeIcon: ThemeIcon;
  surah: number;
  surahName: string;
  /** The surah name in Arabic script, for the calligraphic display line. */
  surahNameAr: string;
  ayahStart: number;
  ayahEnd: number;
  focus: number;
  note: string;
};

export type DailyPick = {
  /** YYYY-MM-DD, server local. */
  date: string;
  pick: DailyCandidate;
  isReview: boolean;
  previousThemeId: string | null;
  timesSeen: number;
  /** Decoys for the spin, ending on the pick. Deterministic, so SSR and CSR agree. */
  reel: DailyCandidate[];
  poolSize: number;
  unseenCount: number;
  totalCount: number;
};

export function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** How many decoys the reel shows before settling. */
const REEL_LENGTH = 18;

export async function selectDaily(userId: string, date = localDateKey()): Promise<DailyPick> {
  const [themes, surahs] = await Promise.all([getThemes(), getSurahs()]);
  const surahName = new Map(surahs.map((s) => [s.surah, s.transliteration]));
  const surahNameAr = new Map(surahs.map((s) => [s.surah, s.name]));

  const all: DailyCandidate[] = themes.flatMap((theme) =>
    theme.entries.map((e) => ({
      themeId: theme.id,
      themeName: theme.name_en,
      themeIcon: theme.icon,
      surah: e.surah,
      surahName: surahName.get(e.surah) ?? `Surah ${e.surah}`,
      surahNameAr: surahNameAr.get(e.surah) ?? "",
      ayahStart: e.ayahStart,
      ayahEnd: e.ayahEnd,
      focus: e.focus,
      note: e.note,
    })),
  );

  if (!all.length) throw new Error("No theme entries are available.");

  const seenRows = await getSeenForUser(userId);
  const seen = new Map(seenRows.map((r) => [`${r.surah}:${r.ayah}`, r]));

  /**
   * The pool is built from what was seen BEFORE today, not from what is seen now.
   *
   * This is what actually makes the day's pick stable. `createSession` marks the focus
   * ayah as seen the moment you start studying, so a pool built from live `seen_ayahs`
   * would lose one member between the spin and the first click — and since the choice is
   * an index into that pool, the "deterministic" daily would quietly move to a different
   * passage as soon as you acted on it. Freezing the cutoff at midnight makes starting
   * today's session invisible to today's own selection.
   */
  const todayStart = new Date(`${date}T00:00:00`).getTime();
  const seenBeforeToday = new Set(
    seenRows
      .filter((r) => new Date(r.lastSeenAt).getTime() < todayStart)
      .map((r) => `${r.surah}:${r.ayah}`),
  );

  // Same rule as the theme picker: drain everything unseen before anything repeats.
  const unseen = all.filter((c) => !seenBeforeToday.has(`${c.surah}:${c.focus}`));
  const pool = unseen.length ? unseen : all;

  const rand = seededRandom(`${userId}:${date}`);
  const pick = pool[Math.floor(rand() * pool.length)];

  // Decoys are drawn from the whole set, not the pool — the reel should look like the
  // breadth of the corpus, and it gives nothing away because the outcome is already fixed.
  const reel: DailyCandidate[] = [];
  for (let i = 0; i < REEL_LENGTH; i++) {
    reel.push(all[Math.floor(rand() * all.length)]);
  }
  reel.push(pick);

  const row = seen.get(`${pick.surah}:${pick.focus}`) ?? null;

  return {
    date,
    pick,
    isReview: !!row,
    previousThemeId: row?.lastThemeId ?? null,
    timesSeen: row?.timesSeen ?? 0,
    reel,
    poolSize: pool.length,
    // Reported against live `seen_ayahs`, not the frozen cutoff — the progress figure
    // should count what you have actually studied, including today.
    unseenCount: all.filter((c) => !seen.has(`${c.surah}:${c.focus}`)).length,
    totalCount: all.length,
  };
}
