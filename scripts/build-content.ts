/**
 * Builds src/data/content.json: the only Qur'an content that ships in the app.
 *
 * Input: data/quran/*.json, from risan/quran-json v3.1.2 (CC-BY-SA 4.0). Arabic from The
 * Noble Qur'an Encyclopedia, Indonesian translation from Kemenag. Neither text is altered
 * here, and neither may be: QuranEnc's terms forbid modifying the translation.
 *
 * WHAT IS LEFT OUT MATTERS MOST. Some verses are worded identically in two surahs, and
 * some are followed by different verses in different places. Asking about those would mark
 * a right answer wrong. They are found by comparing against the WHOLE Qur'an, not only
 * Juz 29 and 30, because a reader who knows the other place is still right. That is why all 114
 * files stay in the repository although 48 of them ship.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { plainArabic } from "../src/lib/arabic.ts";

type Surah = {
  surah: number;
  name: string;
  transliteration: string;
  verses: { ayah: number; ar: string; id: string }[];
};

const files: Surah[] = Array.from({ length: 114 }, (_, i) =>
  JSON.parse(readFileSync(new URL(`../data/quran/${i + 1}.json`, import.meta.url), "utf8")),
);

const surahsByText = new Map<string, Set<number>>();
const followers = new Map<string, Set<string>>();
function add<V>(map: Map<string, Set<V>>, key: string, value: V) {
  const set = map.get(key);
  if (set) set.add(value);
  else map.set(key, new Set([value]));
}
for (const f of files) {
  const plain = f.verses.map((v) => plainArabic(v.ar));
  plain.forEach((p, i) => {
    add(surahsByText, p, f.surah);
    add(followers, p, plain[i + 1] ?? "(end)");
  });
}

/** Word order is only a fair puzzle when there is something to order, and it fits a phone. */
const MIN_WORDS = 3;
const MAX_WORDS = 8;
/** Juz 29 has verses of up to 78 words. Past these limits a question is mostly scrolling. */
const MAX_GUESS_WORDS = 21;
const MAX_ANSWER_WORDS = 14;
const wordCount = (ar: string) => ar.trim().split(/\s+/).length;

const juz = files.filter((f) => f.surah >= 67);
// Questions run from An-Nas backwards, the order in which these surahs are usually learned.
const questions: string[] = [];
for (const f of [...juz].reverse()) {
  f.verses.forEach((v, i) => {
    const plain = plainArabic(v.ar);
    const key = `${f.surah}:${v.ayah}`;
    const short = wordCount(v.ar) <= MAX_GUESS_WORDS;
    const next = f.verses[i + 1];
    if (short && surahsByText.get(plain)!.size === 1) questions.push(`surah|${key}`);
    if (short && next && wordCount(next.ar) <= (f.surah >= 78 ? MAX_GUESS_WORDS : MAX_ANSWER_WORDS) && followers.get(plain)!.size === 1) questions.push(`next|${key}`);
    const words = wordCount(v.ar);
    if (words >= MIN_WORDS && words <= MAX_WORDS) questions.push(`order|${key}`);
  });
}

const out = {
  surahs: juz.map((f) => ({ n: f.surah, name: f.transliteration, ar: f.name })),
  verses: juz.flatMap((f) => f.verses.map((v) => ({ s: f.surah, a: v.ayah, ar: v.ar.trim(), id: v.id }))),
  questions,
};
writeFileSync(new URL("../src/data/content.json", import.meta.url), JSON.stringify(out) + "\n");
const count = (t: string) => questions.filter((q) => q.startsWith(t)).length;
console.log(
  `${out.verses.length} verses. Questions: surah ${count("surah|")}, next ${count("next|")}, order ${count("order|")}`,
);
