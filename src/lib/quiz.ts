import type { RootIndexEntry, Word } from "./content";

/**
 * Root quiz generation and checking.
 *
 * The check is DETERMINISTIC — no model is involved in deciding whether a root is right.
 * Word selection is seeded on the session id, so refreshing the page gives you the same
 * words rather than quietly rerolling the exercise you were part-way through.
 */

/* ------------------------------------------------------- Arabic handling */

/** Buckwalter -> Arabic, consonants and hamza carriers only (roots carry no vowels). */
const BUCKWALTER: Record<string, string> = {
  "'": "ء", "|": "آ", ">": "أ", "&": "ؤ", "<": "إ", "}": "ئ",
  A: "ا", b: "ب", p: "ة", t: "ت", v: "ث", j: "ج", H: "ح", x: "خ",
  d: "د", "*": "ذ", r: "ر", z: "ز", s: "س", $: "ش", S: "ص", D: "ض",
  T: "ط", Z: "ظ", E: "ع", g: "غ", f: "ف", q: "ق", k: "ك", l: "ل",
  m: "م", n: "ن", h: "ه", w: "و", Y: "ى", y: "ي", "{": "ٱ",
};

const DIACRITICS = /[ً-ْٰـۖ-ۭ]/g;

function fromBuckwalter(input: string): string {
  return [...input].map((c) => BUCKWALTER[c] ?? c).join("");
}

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

/**
 * Normalises a root for comparison.
 *
 * Hamza carriers collapse to their bare forms deliberately: this exercise tests whether
 * you identified the three root letters, not whether you reproduced the orthography of
 * the hamza. Typing اخذ for أخذ is a correct answer.
 */
export function normalizeRoot(input: string): string {
  let s = (input ?? "").trim();
  if (!s) return "";

  // Accept "ح ي ي", "h-y-y", "ح,ي,ي"
  s = s.replace(/[\s\-_,./]+/g, "");

  // Latin input is treated as Buckwalter.
  if (!hasArabic(s)) s = fromBuckwalter(s);

  s = s.replace(DIACRITICS, "");
  s = s
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ء/g, "ا");

  return s;
}

export function checkRoot(userInput: string, expectedRoot: string): boolean {
  const a = normalizeRoot(userInput);
  const b = normalizeRoot(expectedRoot);
  return a.length > 0 && a === b;
}

/* --------------------------------------------------------- Seeded picking */

function xmur3(str: string) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRandom(seed: string) {
  return mulberry32(xmur3(seed)());
}

/* ------------------------------------------------------- Quiz word choice */

export type QuizWord = {
  /** Which ayah the word is in. Normally the focus ayah — see the fallback note below. */
  ayah: number;
  position: number;
  form: string;
  root: string;
  lemma: string | null;
  tag: string;
  /** Occurrences of this root across the whole Quran. */
  rootFrequency: number;
  /** Whether a genuine Lane's Lexicon entry backs this root. */
  hasLane: boolean;
  /** True when the word came from the passage rather than the focus ayah. */
  fromContext: boolean;
};

const MIN_WORDS = 2;
const MAX_WORDS = 3;

export type AyahWords = { ayah: number; words: Word[] };

/**
 * Picks the words to quiz.
 *
 * Excluded: particles (tag P), pronouns, and proper nouns — none of them reward a root
 * search. Lane-backed roots are strongly preferred so the reveal is always substantive;
 * of those, rarer roots are preferred because they are the ones actually worth looking up.
 *
 * Words come from the FOCUS ayah. A handful of focus ayahs are lexically too thin to
 * yield two content words (83:1 — "Woe to the defrauders" — has exactly one), so rather
 * than serve a one-word quiz the picker falls back to the rest of the passage and marks
 * those words `fromContext` so the UI can say where they came from.
 */
export function pickQuizWords(
  passage: AyahWords[],
  focusAyah: number,
  rootIndex: Record<string, RootIndexEntry>,
  seed: string,
): QuizWord[] {
  const candidates = passage.flatMap(({ ayah, words }) =>
    words
      .filter(
        (w) =>
          w.root &&
          (w.tag === "N" || w.tag === "V") &&
          !w.flags.includes("PRON") &&
          !w.flags.includes("PN") &&
          rootIndex[w.root],
      )
      .map((w) => ({ ayah, w })),
  );

  if (!candidates.length) return [];

  const rand = seededRandom(seed);
  const scored = candidates.map(({ ayah, w }) => {
    const meta = rootIndex[w.root!];
    // Rarer roots score higher; Lane-backed roots get a decisive boost; focus-ayah words
    // outrank every context word so the fallback only engages when it has to.
    const rarity = 1 / Math.log2((meta.freq || 1) + 4);
    const focusBoost = ayah === focusAyah ? 10 : 0;
    return { ayah, w, meta, score: focusBoost + rarity + (meta.hasLane ? 1 : 0) + rand() * 0.35 };
  });

  scored.sort((a, b) => b.score - a.score);

  // Never ask the same root twice in one session.
  const chosen: typeof scored = [];
  const usedRoots = new Set<string>();
  for (const s of scored) {
    if (usedRoots.has(s.w.root!)) continue;
    usedRoots.add(s.w.root!);
    chosen.push(s);
    if (chosen.length === MAX_WORDS) break;
  }

  return chosen
    .sort((a, b) => a.ayah - b.ayah || a.w.p - b.w.p)
    .slice(0, Math.max(MIN_WORDS, Math.min(MAX_WORDS, chosen.length)))
    .map(({ ayah, w, meta }) => ({
      ayah,
      position: w.p,
      form: w.form,
      root: w.root!,
      lemma: w.lemma,
      tag: w.tag,
      rootFrequency: meta.freq,
      hasLane: meta.hasLane,
      fromContext: ayah !== focusAyah,
    }));
}
