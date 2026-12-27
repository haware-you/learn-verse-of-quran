import raw from "../data/content.json";
import { plainArabic } from "./arabic.ts";

export type Mode = "guess" | "puzzle";
export type QuestionType = "surah" | "next" | "order";
export type Question = { id: string; type: QuestionType; key: string; surah: number };
export type Verse = { key: string; s: number; a: number; ar: string; id: string; plain: string; words: string[] };

/** From An-Nas backwards, the order in which these surahs are usually learned. */
export const PATH: number[] = raw.surahs.map((s) => s.n).reverse();
export const juzOf = (surah: number): 29 | 30 => (surah >= 78 ? 30 : 29);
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
export const questionById = new Map(questions.map((q) => [q.id, q]));

export const modeOf = (t: QuestionType): Mode => (t === "order" ? "puzzle" : "guess");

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
