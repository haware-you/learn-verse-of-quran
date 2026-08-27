/**
 * Builds data/quran/{surah}.json and data/surahs.json from risan/quran-json v3.1.2.
 *
 * Source: https://github.com/risan/quran-json  (CC-BY-SA 4.0)
 *   - Arabic:     Uthmani text from The Noble Qur'an Encyclopedia
 *   - Indonesian: Indonesian Ministry of Religious Affairs (Kemenag)
 *   - English:    Saheeh International (via tanzil.net)
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const CDN = "https://cdn.jsdelivr.net/npm/quran-json@3.1.2/dist";
const OUT = join(process.cwd(), "data", "quran");

type Verse = { id: number; text: string; translation?: string };
type Chapter = {
  id: number;
  name: string;
  transliteration: string;
  translation?: string;
  type: string;
  total_verses: number;
  verses: Verse[];
};

async function fetchJson<T>(file: string): Promise<T> {
  const res = await fetch(`${CDN}/${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

async function main() {
  console.log("Fetching Quran text and translations…");
  const [ar, idn, eng] = await Promise.all([
    fetchJson<Chapter[]>("quran.json"),
    fetchJson<Chapter[]>("quran_id.json"),
    fetchJson<Chapter[]>("quran_en.json"),
  ]);

  if (ar.length !== 114) throw new Error(`Expected 114 chapters, got ${ar.length}`);

  await mkdir(OUT, { recursive: true });

  const surahIndex: unknown[] = [];
  let totalAyahs = 0;

  for (let i = 0; i < 114; i++) {
    const a = ar[i], d = idn[i], e = eng[i];
    if (a.id !== d.id || a.id !== e.id) throw new Error(`Chapter misalignment at index ${i}`);
    if (a.verses.length !== a.total_verses) {
      throw new Error(`Surah ${a.id}: total_verses=${a.total_verses} but ${a.verses.length} verses present`);
    }

    const verses = a.verses.map((v, j) => {
      const dv = d.verses[j], ev = e.verses[j];
      if (dv.id !== v.id || ev.id !== v.id) {
        throw new Error(`Verse misalignment at ${a.id}:${v.id}`);
      }
      return { ayah: v.id, ar: v.text, id: dv.translation ?? "", en: ev.translation ?? "" };
    });

    totalAyahs += verses.length;

    await writeFile(
      join(OUT, `${a.id}.json`),
      JSON.stringify({
        surah: a.id,
        name: a.name,
        transliteration: a.transliteration,
        translationEn: e.translation ?? "",
        translationId: d.translation ?? "",
        revelation: a.type,
        totalVerses: a.total_verses,
        verses,
      }),
    );

    surahIndex.push({
      surah: a.id,
      name: a.name,
      transliteration: a.transliteration,
      translationEn: e.translation ?? "",
      revelation: a.type,
      totalVerses: a.total_verses,
    });
  }

  await writeFile(join(process.cwd(), "data", "surahs.json"), JSON.stringify(surahIndex, null, 2));

  // Assertion from the plan: the Qur'an has exactly 6,236 ayahs.
  if (totalAyahs !== 6236) throw new Error(`Expected 6236 ayahs, got ${totalAyahs}`);
  console.log(`OK  114 surahs, ${totalAyahs} ayahs -> data/quran/, data/surahs.json`);
}

main().catch((err) => {
  console.error("build-quran failed:", err.message);
  process.exit(1);
});
