/**
 * Prefetches tafsir and asbab al-nuzul for the theme pool only — never all 6,236 ayahs.
 *
 * Source: spa5k/tafsir_api via jsDelivr. No API key, no rate limit imposed — we
 * self-limit anyway out of courtesy.
 *
 * Two passes, because the two resources are needed at different granularity:
 *   - TAFSIR for each FOCUS ayah only (that is the verse under study).
 *   - ASBAB for EVERY ayah inside every range, because the occasion of revelation can
 *     attach to any verse in a passage, not just the focus.
 *
 * VERIFIED API BEHAVIOUR: a 404 means "no entry exists for this ayah" — it is the normal
 * negative response, not an error. 200 always carried substantive text in probing.
 * Al-Wahidi's coverage in this dataset is partial (e.g. 93:1 returns 404 despite the
 * well-known occasion), so Stage 3 simply appears less often than the book would suggest.
 *
 * Fully resumable: existing files are skipped, and known-404s are recorded so a re-run
 * does not re-request them.
 */
import { mkdir, writeFile, readFile, access, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Theme } from "../src/lib/theme-tokens.ts";

const BASE = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir";
const OUT = join(process.cwd(), "data", "tafsir");
const THEMES_DIR = join(process.cwd(), "data", "themes");

/**
 * Tafsir for the focus ayah.
 *
 * NOTE: editions.json also advertises `in-tafsir-jalalayn` as an Indonesian edition, but
 * that edition is a phantom — it is listed in the manifest while every ayah returns 404,
 * verified against the live CDN across the whole theme pool (0 hits from 212 requests).
 * It is replaced here by English Ibn Kathir, which is real, far more substantial, and
 * gives the AI feedback stage much better grounding. Only two genuine Indonesian tafsirs
 * exist in this API.
 */
const TAFSIR_EDITIONS = ["id-tafsir-as-saadi", "indonesian-mokhtasar", "en-tafisr-ibn-kathir"] as const;
/** English — no Indonesian edition of an asbab work exists in this API. */
const ASBAB_EDITION = "en-asbab-al-nuzul-by-al-wahidi";

const CONCURRENCY = 5;
const MIN_TEXT_LEN = 20;

type Ref = { s: number; a: number };
const key = (r: Ref) => `${r.s}-${r.a}`;

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function loadMissing(slug: string): Promise<Set<string>> {
  const p = join(OUT, slug, "_missing.json");
  if (!(await exists(p))) return new Set();
  return new Set(JSON.parse(await readFile(p, "utf8")) as string[]);
}

/** Runs `worker` over `items` with a fixed concurrency and a small pacing delay. */
async function pool<T>(items: T[], worker: (item: T) => Promise<void>, onTick: () => void) {
  let i = 0;
  const runners = Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await worker(item);
      onTick();
      await new Promise((r) => setTimeout(r, 1000 / CONCURRENCY));
    }
  });
  await Promise.all(runners);
}

async function fetchEdition(slug: string, refs: Ref[], label: string) {
  const dir = join(OUT, slug);
  await mkdir(dir, { recursive: true });

  const missing = await loadMissing(slug);
  const todo: Ref[] = [];
  for (const r of refs) {
    if (missing.has(key(r))) continue;
    if (await exists(join(dir, `${key(r)}.json`))) continue;
    todo.push(r);
  }

  let hit = 0;
  let miss = 0;
  let fail = 0;
  let done = 0;
  const start = Date.now();

  process.stdout.write(`${label}: ${todo.length} to fetch (${refs.length - todo.length} already cached)\n`);

  await pool(
    todo,
    async (r) => {
      try {
        const res = await fetch(`${BASE}/${slug}/${r.s}/${r.a}.json`);
        if (res.status === 404) {
          missing.add(key(r));
          miss++;
          return;
        }
        if (!res.ok) {
          fail++;
          return;
        }
        const body = (await res.json()) as { text?: string };
        const text = (body.text ?? "").trim();
        if (text.length < MIN_TEXT_LEN) {
          missing.add(key(r));
          miss++;
          return;
        }
        await writeFile(join(dir, `${key(r)}.json`), JSON.stringify({ surah: r.s, ayah: r.a, text }));
        hit++;
      } catch {
        fail++;
      }
    },
    () => {
      done++;
      if (done % 50 === 0 || done === todo.length) {
        const rate = done / ((Date.now() - start) / 1000);
        process.stdout.write(`   ${done}/${todo.length}  (${rate.toFixed(1)}/s)\n`);
      }
    },
  );

  await writeFile(join(dir, "_missing.json"), JSON.stringify([...missing].sort()));
  console.log(`   ${slug}: ${hit} fetched, ${miss} with no entry, ${fail} failed`);
  return { hit, miss, fail };
}

async function main() {
  const files = (await readdir(THEMES_DIR)).filter((f) => f.endsWith(".json"));
  const themes: Theme[] = await Promise.all(
    files.map(async (f) => JSON.parse(await readFile(join(THEMES_DIR, f), "utf8"))),
  );

  // Dedupe: ranges overlap heavily across themes, so the union is much smaller than the sum.
  const focusSet = new Map<string, Ref>();
  const allSet = new Map<string, Ref>();
  for (const t of themes) {
    for (const e of t.entries) {
      focusSet.set(`${e.surah}:${e.focus}`, { s: e.surah, a: e.focus });
      for (let a = e.ayahStart; a <= e.ayahEnd; a++) {
        allSet.set(`${e.surah}:${a}`, { s: e.surah, a });
      }
    }
  }
  const focusRefs = [...focusSet.values()];
  const allRefs = [...allSet.values()];

  console.log(`Themes: ${themes.length}`);
  console.log(`Distinct focus ayahs (tafsir): ${focusRefs.length}`);
  console.log(`Distinct range ayahs (asbab):  ${allRefs.length}`);
  console.log(
    `Estimated requests: ${focusRefs.length * TAFSIR_EDITIONS.length + allRefs.length}\n`,
  );

  for (const slug of TAFSIR_EDITIONS) {
    await fetchEdition(slug, focusRefs, `tafsir ${slug}`);
  }
  await fetchEdition(ASBAB_EDITION, allRefs, `asbab ${ASBAB_EDITION}`);

  // Build the index that decides whether Stage 3 appears at all.
  const asbabDir = join(OUT, ASBAB_EDITION);
  const present = (await readdir(asbabDir))
    .filter((f) => f.endsWith(".json") && f !== "_missing.json")
    .map((f) => f.replace(/\.json$/, "").replace("-", ":"));
  await writeFile(
    join(process.cwd(), "data", "asbab-index.json"),
    JSON.stringify(present.sort()),
  );

  const pct = ((100 * present.length) / allRefs.length).toFixed(1);
  console.log(`\nasbab-index: ${present.length} of ${allRefs.length} range ayahs have an entry (${pct}%)`);
  console.log("OK  -> data/tafsir/, data/asbab-index.json");
}

main().catch((err) => {
  console.error("prefetch-tafsir failed:", err.message);
  process.exit(1);
});
