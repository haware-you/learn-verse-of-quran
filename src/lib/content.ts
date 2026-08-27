import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Theme, ThemeEntry } from "./theme-tokens";
import { THEME_ORDER } from "./theme-tokens";

/**
 * Reads the prebuilt data in data/. Everything here is local and offline —
 * no network call happens at request time, which is why reading, the root quiz,
 * the tafsir and the asbab all keep working with the network unplugged.
 */

const DATA = join(process.cwd(), "data");

// The data is immutable at runtime, so caching it forever is safe and avoids
// re-reading the same surah on every request.
const cache = new Map<string, unknown>();

async function loadJson<T>(relPath: string): Promise<T> {
  const hit = cache.get(relPath);
  if (hit !== undefined) return hit as T;
  const parsed = JSON.parse(await readFile(join(DATA, relPath), "utf8")) as T;
  cache.set(relPath, parsed);
  return parsed;
}

async function loadJsonOrNull<T>(relPath: string): Promise<T | null> {
  if (cache.has(relPath)) return cache.get(relPath) as T | null;
  try {
    const parsed = JSON.parse(await readFile(join(DATA, relPath), "utf8")) as T;
    cache.set(relPath, parsed);
    return parsed;
  } catch {
    cache.set(relPath, null);
    return null;
  }
}

/* ------------------------------------------------------------------ Quran */

export type Verse = { ayah: number; ar: string; id: string; en: string };

export type SurahFile = {
  surah: number;
  name: string;
  transliteration: string;
  translationEn: string;
  translationId: string;
  revelation: string;
  totalVerses: number;
  verses: Verse[];
};

export type SurahMeta = {
  surah: number;
  name: string;
  transliteration: string;
  translationEn: string;
  revelation: string;
  totalVerses: number;
};

export const getSurahs = () => loadJson<SurahMeta[]>("surahs.json");

export const getSurah = (surah: number) => loadJson<SurahFile>(`quran/${surah}.json`);

export async function getSurahMeta(surah: number): Promise<SurahMeta> {
  const all = await getSurahs();
  const found = all.find((s) => s.surah === surah);
  if (!found) throw new Error(`Unknown surah ${surah}`);
  return found;
}

/** The verses of a passage, inclusive of both ends. */
export async function getPassage(surah: number, start: number, end: number): Promise<Verse[]> {
  const s = await getSurah(surah);
  return s.verses.filter((v) => v.ayah >= start && v.ayah <= end);
}

/* ------------------------------------------------------------- Morphology */

export type Word = {
  p: number;
  form: string;
  stem: string;
  root: string | null;
  lemma: string | null;
  /** N | P | V */
  tag: string;
  flags: string[];
};

export async function getWords(surah: number, ayah: number): Promise<Word[]> {
  const file = await loadJson<Record<string, Word[]>>(`morphology/${surah}.json`);
  return file[String(ayah)] ?? [];
}

/* ------------------------------------------------------------------ Roots */

export type RootIndexEntry = { id: number; rb: string; freq: number; hasLane: boolean };

export const getRootIndex = () => loadJson<Record<string, RootIndexEntry>>("roots-index.json");

export type RootRecord = {
  id: number;
  root: string;
  buckwalter: string;
  /** Verbatim Lane's Lexicon entry, or null where no Lane match exists (19% of roots). */
  lane: string | null;
  /** MACHINE-GENERATED. Never render this as though it were lexicography. */
  machineSummary: string | null;
  provenance: string;
  confidence: string;
  quranFrequency: number;
  occurrenceCount: number;
  distinctForms: number;
  forms: { form: string; count: number }[];
  occurrences: { s: number; a: number; w: number; form: string; lemma: string | null }[];
  morphologicalForms: unknown;
};

export async function getRoot(root: string): Promise<RootRecord | null> {
  const index = await getRootIndex();
  const entry = index[root];
  if (!entry) return null;
  return loadJsonOrNull<RootRecord>(`roots/${entry.id}.json`);
}

/* ----------------------------------------------------------------- Tafsir */

/**
 * `in-tafsir-jalalayn` is advertised by the API manifest but has no data behind it
 * (every ayah 404s), so only two genuine Indonesian tafsirs exist. English Ibn Kathir
 * fills the third slot — it is real, substantial, and matches the bilingual ID+EN choice.
 */
export const TAFSIR_EDITIONS = [
  { slug: "id-tafsir-as-saadi", name: "Tafsir as-Sa'di", lang: "Indonesian" },
  { slug: "indonesian-mokhtasar", name: "Al-Mukhtasar", lang: "Indonesian" },
  { slug: "en-tafisr-ibn-kathir", name: "Tafsir Ibn Kathir", lang: "English" },
] as const;

export const ASBAB_EDITION = {
  slug: "en-asbab-al-nuzul-by-al-wahidi",
  name: "Asbab al-Nuzul by al-Wahidi",
  lang: "English",
} as const;

export type TafsirEntry = { slug: string; name: string; lang: string; text: string };

export async function getTafsir(surah: number, ayah: number): Promise<TafsirEntry[]> {
  const out: TafsirEntry[] = [];
  for (const ed of TAFSIR_EDITIONS) {
    const file = await loadJsonOrNull<{ text: string }>(`tafsir/${ed.slug}/${surah}-${ayah}.json`);
    if (file?.text) out.push({ slug: ed.slug, name: ed.name, lang: ed.lang, text: file.text });
  }
  return out;
}

/** Returns the asbab entry for one specific ayah, or null when none exists. */
export async function getAsbab(surah: number, ayah: number): Promise<string | null> {
  const file = await loadJsonOrNull<{ text: string }>(
    `tafsir/${ASBAB_EDITION.slug}/${surah}-${ayah}.json`,
  );
  return file?.text ?? null;
}

/**
 * Asbab for a whole passage. Stage 3 appears if ANY ayah in the range has an entry —
 * the occasion of revelation can attach to any verse in a passage, not only the focus.
 */
export async function getPassageAsbab(
  surah: number,
  start: number,
  end: number,
): Promise<{ ayah: number; text: string }[]> {
  const out: { ayah: number; text: string }[] = [];
  for (let a = start; a <= end; a++) {
    const text = await getAsbab(surah, a);
    if (text) out.push({ ayah: a, text });
  }
  return out;
}

/* ----------------------------------------------------------------- Themes */

let themesCache: Theme[] | null = null;

export async function getThemes(): Promise<Theme[]> {
  if (themesCache) return themesCache;
  const dir = join(DATA, "themes");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
  const loaded = await Promise.all(
    files.map(async (f) => JSON.parse(await readFile(join(dir, f), "utf8")) as Theme),
  );
  const rank = (id: string) => {
    const i = (THEME_ORDER as readonly string[]).indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  themesCache = loaded.sort((a, b) => rank(a.id) - rank(b.id));
  return themesCache;
}

export async function getTheme(id: string): Promise<Theme | null> {
  const all = await getThemes();
  return all.find((t) => t.id === id) ?? null;
}

export type { Theme, ThemeEntry };
