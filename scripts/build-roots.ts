/**
 * Builds data/roots/{id}.json + data/roots-index.json.
 *
 * Source: aliozdenisik/quran-arabic-roots-lane-lexicon (GPL-3.0), which is itself
 * derived from the Quranic Arabic Corpus + Lane's Lexicon.
 *
 * IMPORTANT PROVENANCE FINDING -- the dataset is not uniformly "Lane's Lexicon":
 *   - 1337 / 1651 roots (81%) have `source: "lane"` with a genuine, verbatim
 *     Lane's Lexicon entry in `definition_en`. This is real lexicography.
 *   -  314 / 1651 roots (19%) are `source: "corpus_only"` -- no Lane match at all,
 *     and their `definition_en` is null.
 *   - `summary_en` exists for 1628 roots but is MACHINE-GENERATED (max 200 chars),
 *     including for every corpus_only root that has no lexicon backing whatsoever.
 *
 * So the two are kept in SEPARATE fields and are never merged. The UI must present
 * `lane` as sourced lexicography and `machineSummary` as machine-generated, and must
 * never show the latter as if it were the former. Weighted by actual Quranic
 * occurrences, Lane covers 80.4% of rooted words.
 *
 * Turkish fields (definition_tr / summary_tr) are dropped -- out of scope, and they
 * are the bulk of the 11.5 MB source.
 */
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join } from "node:path";

const SRC =
  "https://raw.githubusercontent.com/aliozdenisik/quran-arabic-roots-lane-lexicon/main/quran_arabic_roots_lane_lexicon_2026-02-12.json";
const CACHE = join(process.cwd(), "data", ".cache");
const OUT = join(process.cwd(), "data", "roots");

const MAX_FORMS = 40;
const MAX_OCCURRENCES = 60;

type LexRoot = {
  id: number;
  root: string;
  root_buckwalter: string;
  definition_en: string | null;
  summary_en: string | null;
  morphological_forms: unknown;
  quran_frequency: number | null;
  source: string;
  confidence: string;
};

type Occurrence = { s: number; a: number; w: number; form: string; lemma: string | null };

async function getSource(): Promise<{ roots: LexRoot[] }> {
  await mkdir(CACHE, { recursive: true });
  const cached = join(CACHE, "roots-raw.json");
  try {
    await access(cached);
    console.log("Using cached roots-raw.json");
    return JSON.parse(await readFile(cached, "utf8"));
  } catch {
    console.log("Downloading Lane lexicon root dataset (12 MB)…");
    const res = await fetch(SRC);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    await writeFile(cached, text);
    return JSON.parse(text);
  }
}

async function main() {
  const lex = await getSource();
  const occPath = join(CACHE, "root-occurrences.json");
  try {
    await access(occPath);
  } catch {
    throw new Error("data/.cache/root-occurrences.json missing -- run `npm run data:morphology` first");
  }
  const occurrences: Record<string, Occurrence[]> = JSON.parse(await readFile(occPath, "utf8"));

  if (lex.roots.length !== 1651) throw new Error(`Expected 1651 lexicon roots, got ${lex.roots.length}`);

  // The two datasets were verified to align exactly, so a mismatch means a source changed.
  const lexSet = new Set(lex.roots.map((r) => r.root));
  const morphSet = new Set(Object.keys(occurrences));
  const missing = [...morphSet].filter((r) => !lexSet.has(r));
  if (missing.length) {
    throw new Error(`${missing.length} morphology roots absent from the lexicon: ${missing.slice(0, 8).join(" ")}`);
  }

  await mkdir(OUT, { recursive: true });

  const index: Record<string, { id: number; rb: string; freq: number; hasLane: boolean }> = {};
  let laneCount = 0;

  for (const r of lex.roots) {
    const occ = occurrences[r.root] ?? [];

    // Distinct surface forms with counts -- more useful for study than raw locations.
    const formCounts = new Map<string, number>();
    for (const o of occ) formCounts.set(o.form, (formCounts.get(o.form) ?? 0) + 1);
    const forms = [...formCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_FORMS)
      .map(([form, count]) => ({ form, count }));

    const hasLane = r.source === "lane" && !!r.definition_en;
    if (hasLane) laneCount++;

    await writeFile(
      join(OUT, `${r.id}.json`),
      JSON.stringify({
        id: r.id,
        root: r.root,
        buckwalter: r.root_buckwalter,
        /** Verbatim Lane's Lexicon entry. null for the 19% with no Lane match. */
        lane: hasLane ? r.definition_en : null,
        /** MACHINE-GENERATED. Must be labelled as such in the UI. Never a substitute for `lane`. */
        machineSummary: r.summary_en ?? null,
        provenance: r.source,
        confidence: r.confidence,
        quranFrequency: r.quran_frequency ?? occ.length,
        occurrenceCount: occ.length,
        distinctForms: formCounts.size,
        forms,
        occurrences: occ.slice(0, MAX_OCCURRENCES),
        morphologicalForms: r.morphological_forms ?? null,
      }),
    );

    index[r.root] = {
      id: r.id,
      rb: r.root_buckwalter,
      freq: occ.length,
      hasLane,
    };
  }

  await writeFile(join(process.cwd(), "data", "roots-index.json"), JSON.stringify(index));

  const pct = ((100 * laneCount) / lex.roots.length).toFixed(1);
  console.log(`   roots written:        ${lex.roots.length}`);
  console.log(`   with Lane's Lexicon:  ${laneCount} (${pct}%)`);
  console.log(`   machine-summary only: ${lex.roots.length - laneCount}`);
  if (laneCount !== 1337) throw new Error(`Expected 1337 Lane-backed roots, got ${laneCount}`);
  console.log("OK  -> data/roots/, data/roots-index.json");
}

main().catch((err) => {
  console.error("build-roots failed:", err.message);
  process.exit(1);
});
