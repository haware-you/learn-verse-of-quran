import raw from "../data/content.json";
import { plainArabic } from "./arabic.ts";

export type Mode = "guess" | "puzzle" | "meaning";
export type QuestionType = "surah" | "next" | "order" | "mean";
/** `word` is set for "mean" only: which word of the verse, and what it means there. */
export type Question = { id: string; type: QuestionType; key: string; surah: number; word?: Word };
export type Word = { at: number; meaning: string; kind: string; /** One or more, comma separated. */ group?: string };
export type Verse = { key: string; s: number; a: number; ar: string; id: string; plain: string; words: string[] };

/** From An-Nas backwards, the order in which these surahs are usually learned. */
export const PATH: number[] = raw.surahs.map((s) => s.n).reverse();
export type Juz = 26 | 27 | 28 | 29 | 30;
/** By where the surah begins. Adh-Dhariyat (51) runs on into Juz 27, and counts as Juz 26. */
export const juzOf = (surah: number): Juz => (surah >= 78 ? 30 : surah >= 67 ? 29 : surah >= 58 ? 28 : surah >= 52 ? 27 : 26);
/** Each juz with its surahs, in path order. */
export const JUZ: { juz: Juz; surahs: number[] }[] = ([30, 29, 28, 27, 26] as const).map((juz) => ({
  juz,
  surahs: PATH.filter((n) => juzOf(n) === juz),
}));
export const surahName = new Map(raw.surahs.map((s) => [s.n, s.name]));

export const verses = new Map<string, Verse>(
  raw.verses.map((v) => {
    const key = `${v.s}:${v.a}`;
    return [key, { ...v, key, plain: plainArabic(v.ar), words: v.ar.split(/\s+/) }];
  }),
);

export const questions: Question[] = raw.questions.map((id) => {
  const [type, key] = id.split("|");
  return { id, type: type as QuestionType, key, surah: Number(key.split(":")[0]) };
});
/**
 * The Arti game: what a key word means. Kept apart from `questions`, so it never appears in
 * the other rounds and never changes how full a lantern is.
 */
export const vocabulary: (Question & { word: Word })[] = raw.words.map((w) => ({
  id: `mean|${w.k}|${w.i}`,
  type: "mean",
  key: w.k,
  surah: Number(w.k.split(":")[0]),
  word: { at: w.i, meaning: w.id, kind: w.t, group: (w as { g?: string }).g },
}));
export const questionById = new Map([...questions, ...vocabulary].map((q) => [q.id, q]));

export const modeOf = (t: QuestionType): Mode => (t === "mean" ? "meaning" : t === "order" ? "puzzle" : "guess");
/** The Arabic of the word a "mean" question asks about. */
export const wordOf = (q: Question): string => verse(q.key).words[q.word!.at];

export function verse(key: string): Verse {
  const v = verses.get(key);
  if (!v) throw new Error(`No verse ${key}`);
  return v;
}

/** How long the longest of these verses is. Options share one size, so size never hints at the answer. */
export function lengthOf(...keys: string[]): "short" | "long" | "longest" {
  const words = Math.max(...keys.map((k) => verse(k).words.length));
  return words > 11 ? "longest" : words > 7 ? "long" : "short";
}

export function reference(key: string): string {
  const v = verse(key);
  return `${surahName.get(v.s)} ${v.s}:${v.a}`;
}

export function nextKey(key: string): string {
  const v = verse(key);
  return `${v.s}:${v.a + 1}`;
}
