import { getTheme } from "./content";
import { getSeenForUser } from "./queries";
import type { ThemeEntry } from "./theme-tokens";

/**
 * Picks the next passage for a theme.
 *
 * `seen_ayahs` is theme-INDEPENDENT and keyed on the focus ayah. Because themes overlap
 * deliberately (4:2-10 lives in ahkam, muamalah and family), that is what stops the same
 * passage arriving from a second theme right after you studied it — and what lets a
 * genuine repeat be labelled as a review naming the theme you last saw it under, rather
 * than being served as if it were new.
 */

export type Selection = {
  entry: ThemeEntry;
  isReview: boolean;
  previousThemeId: string | null;
  timesSeen: number;
  /** How much of this theme you have already worked through. */
  progress: { seen: number; total: number };
};

type SeenRow = {
  surah: number;
  ayah: number;
  timesSeen: number;
  lastThemeId: string;
  lastSeenAt: Date;
};

const DAY = 86_400_000;

export async function selectEntry(userId: string, themeId: string): Promise<Selection> {
  const theme = await getTheme(themeId);
  if (!theme) throw new Error(`Unknown theme "${themeId}"`);
  if (!theme.entries.length) throw new Error(`Theme "${themeId}" has no entries`);

  const seenRows = (await getSeenForUser(userId)) as SeenRow[];
  const seen = new Map(seenRows.map((r) => [`${r.surah}:${r.ayah}`, r]));

  const withSeen = theme.entries.map((entry) => ({
    entry,
    row: seen.get(`${entry.surah}:${entry.focus}`) ?? null,
  }));

  const unseen = withSeen.filter((x) => !x.row);
  const progress = { seen: withSeen.length - unseen.length, total: withSeen.length };

  // Unseen entries are exhausted before anything repeats. Only once the theme is fully
  // worked through does it degrade into weighted review rather than erroring.
  const pool = unseen.length ? unseen : withSeen;

  const now = Date.now();
  const weighted = pool.map((x) => {
    if (!x.row) return { ...x, weight: 1 };
    const recencyDays = (now - new Date(x.row.lastSeenAt).getTime()) / DAY;
    // Recently-seen and often-seen passages sink; both recover over time.
    const recency = Math.min(1, Math.max(0.05, recencyDays / 30));
    return { ...x, weight: (1 / (x.row.timesSeen + 1)) * recency };
  });

  const total = weighted.reduce((sum, x) => sum + x.weight, 0);
  let r = Math.random() * total;
  let chosen = weighted[weighted.length - 1];
  for (const candidate of weighted) {
    r -= candidate.weight;
    if (r <= 0) {
      chosen = candidate;
      break;
    }
  }

  return {
    entry: chosen.entry,
    isReview: !!chosen.row,
    previousThemeId: chosen.row?.lastThemeId ?? null,
    timesSeen: chosen.row?.timesSeen ?? 0,
    progress,
  };
}
