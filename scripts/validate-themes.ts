/**
 * Validates data/themes/*.json against the real surah verse counts.
 *
 * This is a real check, not a formality. A range whose `focus` falls outside its own
 * bounds, or an `ayahEnd` past the end of the surah, would silently serve a truncated
 * or wrong passage — the most likely data bug in this project, and one that is invisible
 * in the UI because the page would still render something plausible.
 *
 * Duplicates WITHIN a theme are an error. Duplicates ACROSS themes are expected and
 * intentional: the same passage under a different theme is a different lens.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { THEME_COLORS, THEME_ICONS, type Theme } from "../src/lib/theme-tokens.ts";

const THEMES_DIR = join(process.cwd(), "data", "themes");

type SurahMeta = { surah: number; transliteration: string; totalVerses: number };

async function main() {
  const surahs: SurahMeta[] = JSON.parse(
    await readFile(join(process.cwd(), "data", "surahs.json"), "utf8"),
  );
  const verseCount = new Map(surahs.map((s) => [s.surah, s.totalVerses]));
  if (verseCount.size !== 114) throw new Error("data/surahs.json is incomplete — run `npm run data:quran`");

  const files = (await readdir(THEMES_DIR)).filter((f) => f.endsWith(".json")).sort();
  if (!files.length) throw new Error("No theme files found in data/themes/");

  const errors: string[] = [];
  const warnings: string[] = [];
  // focus ayah key -> themes containing it, to report intentional cross-listing
  const crossList = new Map<string, string[]>();
  let totalEntries = 0;
  let totalRangeAyahs = 0;
  const rows: string[] = [];

  for (const file of files) {
    const theme: Theme = JSON.parse(await readFile(join(THEMES_DIR, file), "utf8"));
    const where = (i: number) => `${file}[${i}]`;

    if (theme.id !== file.replace(/\.json$/, "")) {
      errors.push(`${file}: id "${theme.id}" does not match filename`);
    }
    for (const field of ["name_en", "name_id", "description_en", "source_note"] as const) {
      if (!theme[field]?.trim()) errors.push(`${file}: missing ${field}`);
    }
    if (!THEME_COLORS.includes(theme.color)) errors.push(`${file}: unknown color token "${theme.color}"`);
    if (!THEME_ICONS.includes(theme.icon)) errors.push(`${file}: unknown icon token "${theme.icon}"`);

    const seen = new Map<string, number>();
    let rangeAyahs = 0;

    theme.entries.forEach((e, i) => {
      const total = verseCount.get(e.surah);
      if (!total) {
        errors.push(`${where(i)}: surah ${e.surah} does not exist`);
        return;
      }
      if (e.ayahStart < 1) errors.push(`${where(i)}: ayahStart ${e.ayahStart} < 1`);
      if (e.ayahEnd > total) {
        errors.push(`${where(i)}: ${e.surah}:${e.ayahStart}-${e.ayahEnd} overruns surah ${e.surah} (${total} verses)`);
      }
      if (e.ayahEnd < e.ayahStart) {
        errors.push(`${where(i)}: ayahEnd ${e.ayahEnd} < ayahStart ${e.ayahStart}`);
      }
      if (e.focus < e.ayahStart || e.focus > e.ayahEnd) {
        errors.push(`${where(i)}: focus ${e.focus} outside range ${e.ayahStart}-${e.ayahEnd}`);
      }
      if (!e.note?.trim()) warnings.push(`${where(i)}: empty note`);

      const key = `${e.surah}:${e.ayahStart}-${e.ayahEnd}`;
      if (seen.has(key)) {
        errors.push(`${where(i)}: duplicate of entry [${seen.get(key)}] within the same theme (${key})`);
      } else {
        seen.set(key, i);
      }

      const focusKey = `${e.surah}:${e.focus}`;
      const arr = crossList.get(focusKey) ?? [];
      if (!arr.includes(theme.id)) arr.push(theme.id);
      crossList.set(focusKey, arr);

      rangeAyahs += e.ayahEnd - e.ayahStart + 1;
    });

    totalEntries += theme.entries.length;
    totalRangeAyahs += rangeAyahs;
    const singles = theme.entries.filter((e) => e.ayahStart === e.ayahEnd).length;
    rows.push(
      `  ${theme.id.padEnd(11)} ${String(theme.entries.length).padStart(4)} entries  ` +
        `${String(rangeAyahs).padStart(5)} ayahs  (${singles} single, ${theme.entries.length - singles} ranges)`,
    );
  }

  console.log(`Themes: ${files.length}`);
  rows.forEach((r) => console.log(r));

  const shared = [...crossList.entries()].filter(([, t]) => t.length > 1);
  console.log(`\n  total entries:        ${totalEntries}`);
  console.log(`  total ayahs in ranges: ${totalRangeAyahs} (with duplicates across themes)`);
  console.log(`  distinct focus ayahs:  ${crossList.size}`);
  console.log(`  cross-listed focuses:  ${shared.length} (intentional)`);
  if (shared.length) {
    shared.slice(0, 8).forEach(([k, t]) => console.log(`      ${k} -> ${t.join(", ")}`));
    if (shared.length > 8) console.log(`      … and ${shared.length - 8} more`);
  }

  if (warnings.length) {
    console.log(`\nWarnings (${warnings.length}):`);
    warnings.forEach((w) => console.log(`  ! ${w}`));
  }

  if (errors.length) {
    console.error(`\nFAILED — ${errors.length} error(s):`);
    errors.forEach((e) => console.error(`  x ${e}`));
    process.exit(1);
  }

  console.log("\nOK  all theme entries valid");
}

main().catch((err) => {
  console.error("validate-themes failed:", err.message);
  process.exit(1);
});
