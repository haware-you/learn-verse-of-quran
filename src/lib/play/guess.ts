import { getSurah, getSurahs, type SurahMeta, type Verse } from "../content";
import type { PlayItem } from "../db/schema";
import { ROUND_SIZE } from "./rules";

/**
 * The question pool for Guess ("Tebak"), and how a round is dealt.
 *
 * WHAT IS LEFT OUT MATTERS MOST HERE. Some verses are worded identically in two surahs, and
 * some are followed by different verses in different places. Asking about those would mark a
 * right answer wrong. They are found by comparing against the whole Qur'an, not only Juz 30,
 * because a reader who knows the other place is still right.
 */

export const FIRST_SURAH = 78;
export const LAST_SURAH = 114;

export type GuessType = PlayItem["type"];
export type Question = { type: GuessType; key: string };

type Ayah = { surah: number; ayah: number; text: string; plain: string; words: number; id: string };

export type Pool = {
  surahs: Map<number, SurahMeta>;
  ayahs: Map<string, Ayah>;
  /** Every askable question, from An-Nas backwards. */
  questions: Question[];
};

/** Letters only: vowel and pause marks dropped, alef and ya variants collapsed. */
export function plainArabic(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED\u08D0-\u08FF]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export const questionId = (q: Question) => `${q.type}|${q.key}`;
const refOf = (a: Ayah) => `${a.surah}:${a.ayah}`;

/** The reference that comes after this one, or null at the end of a surah. */
export function nextRef(pool: Pool, key: string): string | null {
  const [s, a] = key.split(":").map(Number);
  const next = `${s}:${a + 1}`;
  return pool.ayahs.has(next) ? next : null;
}

export function correctOption(pool: Pool, q: Question): string {
  if (q.type === "surah") return q.key.split(":")[0];
  const next = nextRef(pool, q.key);
  if (!next) throw new Error(`No verse follows ${q.key}`);
  return next;
}

async function buildPool(): Promise<Pool> {
  const metas = await getSurahs();
  const files = await Promise.all(metas.map((m) => getSurah(m.surah)));

  const surahsByText = new Map<string, Set<number>>();
  const followers = new Map<string, Set<string>>();
  const add = <K, V>(m: Map<K, Set<V>>, k: K, v: V) => {
    const set = m.get(k);
    if (set) set.add(v);
    else m.set(k, new Set([v]));
  };

  const ayahs = new Map<string, Ayah>();
  for (const f of files) {
    const plain = f.verses.map((v: Verse) => plainArabic(v.ar));
    f.verses.forEach((v: Verse, i: number) => {
      add(surahsByText, plain[i], f.surah);
      add(followers, plain[i], plain[i + 1] ?? "(end)");
      if (f.surah >= FIRST_SURAH) {
        ayahs.set(`${f.surah}:${v.ayah}`, {
          surah: f.surah,
          ayah: v.ayah,
          text: v.ar,
          plain: plain[i],
          words: plain[i].split(" ").length,
          id: v.id,
        });
      }
    });
  }

  const pool: Pool = { surahs: new Map(metas.map((m) => [m.surah, m])), ayahs, questions: [] };
  const ordered = [...ayahs.values()].sort((a, b) => b.surah - a.surah || a.ayah - b.ayah);
  for (const a of ordered) {
    const key = refOf(a);
    if (surahsByText.get(a.plain)!.size === 1) pool.questions.push({ type: "surah", key });
    if (nextRef(pool, key) && followers.get(a.plain)!.size === 1) {
      pool.questions.push({ type: "next_ayah", key });
    }
  }
  return pool;
}

let cached: Promise<Pool> | null = null;
/** The text never changes while running, so the pool is built once per process. */
export function getPool(): Promise<Pool> {
  cached ??= buildPool().catch((err) => {
    cached = null;
    throw err;
  });
  return cached;
}

function shuffle<T>(xs: T[], rand: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Three wrong options that are plausible: near by, similar in length, same ending. */
function distractors(pool: Pool, q: Question, rand: () => number): string[] {
  const right = correctOption(pool, q);

  if (q.type === "surah") {
    const n = Number(right);
    const candidates = [];
    for (let s = FIRST_SURAH; s <= LAST_SURAH; s++) if (s !== n) candidates.push(s);
    return candidates
      .map((s) => ({ s, rank: Math.abs(s - n) + rand() * 8 }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
      .map((x) => String(x.s));
  }

  const target = pool.ayahs.get(right)!;
  const prompt = pool.ayahs.get(q.key)!;
  const used = new Set([target.plain, prompt.plain]);
  const ranked = [...pool.ayahs.values()]
    .map((a) => ({
      a,
      rank:
        Math.abs(a.words - target.words) * 2 +
        (a.plain.at(-1) === target.plain.at(-1) ? 0 : 3) +
        (a.surah === target.surah ? 0 : 2) +
        rand() * 5,
    }))
    .sort((x, y) => x.rank - y.rank);

  const out: string[] = [];
  for (const { a } of ranked) {
    if (used.has(a.plain)) continue;
    used.add(a.plain);
    out.push(refOf(a));
    if (out.length === 3) break;
  }
  return out;
}

export function dealItem(pool: Pool, q: Question, rand: () => number): PlayItem {
  const options = shuffle([correctOption(pool, q), ...distractors(pool, q, rand)], rand);
  return { ...q, options, removed: [] };
}

/**
 * Picks the questions for a round: due reviews first, then new ones, then free practice.
 *
 * New questions come from a window that starts at An-Nas and moves back through the juz.
 * A round takes at most two questions from one surah while it can — five in a row from
 * An-Nas would all have the same answer — and never shows the same verse twice.
 */
export function pickQuestions(
  pool: Pool,
  mastery: { itemType: string; itemKey: string; box: number; dueOn: string }[],
  today: string,
  rand: () => number,
): Question[] {
  const byId = new Map(pool.questions.map((q) => [questionId(q), q]));
  const seen = new Set(mastery.map((m) => `${m.itemType}|${m.itemKey}`));

  const due = mastery
    .filter((m) => m.dueOn <= today)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.box - b.box)
    .flatMap((m) => byId.get(`${m.itemType}|${m.itemKey}`) ?? []);

  const fresh = pool.questions.filter((q) => !seen.has(questionId(q)));
  const openSurahs = [...new Set(fresh.map((q) => q.key.split(":")[0]))].slice(0, 5);
  const window = shuffle(
    fresh.filter((q) => openSurahs.includes(q.key.split(":")[0])),
    rand,
  );
  const practice = shuffle(pool.questions, rand);

  const chosen: Question[] = [];
  const verses = new Set<string>();
  const perSurah = new Map<string, number>();
  const take = (from: Question[], cap: number) => {
    for (const q of from) {
      if (chosen.length === ROUND_SIZE) return;
      const surah = q.key.split(":")[0];
      if (verses.has(q.key) || (perSurah.get(surah) ?? 0) >= cap) continue;
      verses.add(q.key);
      perSurah.set(surah, (perSurah.get(surah) ?? 0) + 1);
      chosen.push(q);
    }
  };
  take(due, 2);
  take(window, 2);
  take(due, ROUND_SIZE);
  take(practice, 2);
  return shuffle(chosen, rand);
}
