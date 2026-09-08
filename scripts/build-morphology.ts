/**
 * Builds data/morphology/{surah}.json + data/.cache/root-occurrences.json
 * from mustafa0x/quran-morphology (derived from the Quranic Arabic Corpus v0.4).
 *
 * Attribution required (GPL): http://corpus.quran.com
 *
 * VERIFIED FILE FORMAT (differs from the upstream corpus in three ways):
 *   - 4 tab-separated columns: LOCATION \t FORM \t TAG \t FEATURES
 *   - LOCATION is bare `surah:ayah:word:segment` -- NOT parenthesised like the corpus
 *   - TAG is only ever N | P | V. There is no ADJ or PN tag; those are FEATURES flags.
 *   - ROOT and LEM values are in ARABIC SCRIPT, not Buckwalter.
 * Example: 2:255:6:2 \t حَىُّ \t N \t ROOT:حيي|LEM:حَيّ|MS|NOM
 */
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join } from "node:path";

const SRC = "https://raw.githubusercontent.com/mustafa0x/quran-morphology/master/quran-morphology.txt";
const CACHE = join(process.cwd(), "data", ".cache");
const OUT = join(process.cwd(), "data", "morphology");

export type Word = {
  /** word position within the ayah, 1-based */
  p: number;
  /** full surface form, all segments concatenated */
  form: string;
  /** stem form only (no prefixes/suffixes) */
  stem: string;
  root: string | null;
  lemma: string | null;
  /** N | P | V, from the stem segment */
  tag: string;
  /** feature flags on the stem, e.g. ADJ, PN, PRON, DET */
  flags: string[];
};

type Seg = { seg: number; form: string; tag: string; kv: Record<string, string>; flags: string[] };

async function getSource(): Promise<string> {
  await mkdir(CACHE, { recursive: true });
  const cached = join(CACHE, "quran-morphology.txt");
  try {
    await access(cached);
    console.log("Using cached quran-morphology.txt");
    return readFile(cached, "utf8");
  } catch {
    console.log("Downloading quran-morphology.txt…");
    const res = await fetch(SRC);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    await writeFile(cached, text);
    return text;
  }
}

function parseFeatures(raw: string) {
  const kv: Record<string, string> = {};
  const flags: string[] = [];
  for (const part of raw.split("|")) {
    if (!part) continue;
    const i = part.indexOf(":");
    if (i > 0) kv[part.slice(0, i)] = part.slice(i + 1);
    else flags.push(part);
  }
  return { kv, flags };
}

async function main() {
  const text = await getSource();
  const lines = text.split("\n");

  // surah -> ayah -> word -> segments
  const tree = new Map<number, Map<number, Map<number, Seg[]>>>();
  let segCount = 0;

  for (const line of lines) {
    const t = line.trimEnd();
    if (!t) continue;
    const cols = t.split("\t");
    if (cols.length !== 4) throw new Error(`Expected 4 columns, got ${cols.length}: ${t.slice(0, 80)}`);
    const [loc, form, tag, feats] = cols;
    const [s, a, w, seg] = loc.split(":").map(Number);
    if (!s || !a || !w || !seg) throw new Error(`Bad location: ${loc}`);

    const { kv, flags } = parseFeatures(feats);
    if (!tree.has(s)) tree.set(s, new Map());
    const sm = tree.get(s)!;
    if (!sm.has(a)) sm.set(a, new Map());
    const am = sm.get(a)!;
    if (!am.has(w)) am.set(w, []);
    am.get(w)!.push({ seg, form, tag, kv, flags });
    segCount++;
  }

  await mkdir(OUT, { recursive: true });

  const rootOccurrences: Record<string, { s: number; a: number; w: number; form: string; lemma: string | null }[]> = {};
  let wordCount = 0;
  let ayahCount = 0;

  for (const [surah, ayahs] of [...tree.entries()].sort((x, y) => x[0] - y[0])) {
    const out: Record<string, Word[]> = {};

    for (const [ayah, words] of [...ayahs.entries()].sort((x, y) => x[0] - y[0])) {
      const list: Word[] = [];

      for (const [w, segsRaw] of [...words.entries()].sort((x, y) => x[0] - y[0])) {
        const segs = segsRaw.sort((x, y) => x.seg - y.seg);

        // The stem is the segment that is neither a prefix nor a suffix.
        // Fall back to whichever segment carries the ROOT, then to the first.
        const stemSeg =
          segs.find((g) => !g.flags.includes("PREF") && !g.flags.includes("SUFF")) ??
          segs.find((g) => g.kv.ROOT) ??
          segs[0];

        const rootSeg = segs.find((g) => g.kv.ROOT);
        const root = rootSeg?.kv.ROOT ?? null;
        const lemma = stemSeg.kv.LEM ?? null;

        const word: Word = {
          p: w,
          form: segs.map((g) => g.form).join(""),
          stem: stemSeg.form,
          root,
          lemma,
          tag: stemSeg.tag,
          flags: stemSeg.flags,
        };
        list.push(word);
        wordCount++;

        if (root) {
          (rootOccurrences[root] ??= []).push({ s: surah, a: ayah, w, form: word.form, lemma });
        }
      }

      out[String(ayah)] = list;
      ayahCount++;
    }

    await writeFile(join(OUT, `${surah}.json`), JSON.stringify(out));
  }

  await writeFile(join(CACHE, "root-occurrences.json"), JSON.stringify(rootOccurrences));

  const rootCount = Object.keys(rootOccurrences).length;
  console.log(`   segments: ${segCount}`);
  console.log(`   words:    ${wordCount}`);
  console.log(`   ayahs:    ${ayahCount}`);
  console.log(`   roots:    ${rootCount}`);

  // Assertions from the plan, now pinned to the exact verified counts.
  if (wordCount !== 77429) throw new Error(`Expected 77429 words, got ${wordCount}`);
  if (rootCount !== 1651) throw new Error(`Expected 1651 roots, got ${rootCount}`);
  if (ayahCount !== 6236) throw new Error(`Expected 6236 ayahs, got ${ayahCount}`);

  // Spot-check named in the plan: Ayat al-Kursi.
  const s2 = JSON.parse(await readFile(join(OUT, "2.json"), "utf8")) as Record<string, Word[]>;
  const kursi = s2["255"];
  const hayy = kursi.find((w) => w.p === 6);
  const qayyum = kursi.find((w) => w.p === 7);
  if (hayy?.root !== "حيي") throw new Error(`2:255 word 6 root expected حيي, got ${hayy?.root}`);
  if (qayyum?.root !== "قوم") throw new Error(`2:255 word 7 root expected قوم, got ${qayyum?.root}`);
  console.log(`   spot-check 2:255 -> ${hayy.form}=${hayy.root}, ${qayyum.form}=${qayyum.root}`);
  console.log("OK  -> data/morphology/");
}

main().catch((err) => {
  console.error("build-morphology failed:", err.message);
  process.exit(1);
});
