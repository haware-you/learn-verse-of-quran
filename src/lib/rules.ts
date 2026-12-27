/**
 * The rules of the game: points, stars, levels, reviews, badges. Pure functions, no
 * database and no content, so `npm test` can check them directly.
 */

export const ROUND_SIZE = 5;
export const HINTS_PER_ROUND = 3;
/** Rounds a day, offered in onboarding. The first one is only a default. */
export const DEFAULT_GOAL = 3;
export const GOALS = [1, 3, 5] as const;

/** Days until a question returns, by box. A convention for spacing, not a proven optimum. */
export const REVIEW_DAYS = [1, 3, 7, 14, 30] as const;

/** From this box on, a question has survived a review at least three days later. */
export const STRONG_BOX = 3;

/** `YYYY-MM-DD` plus n days, computed in UTC so daylight saving cannot shift it. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Where a question goes after a first attempt.
 *
 * Practising before the due date never promotes. Otherwise replaying one verse five times
 * in an evening would mark it as learned for a month.
 */
export function review(
  prev: { box: number; dueOn: string } | null,
  isCorrect: boolean,
  today: string,
): { box: number; dueOn: string } {
  if (!isCorrect) return { box: 1, dueOn: addDays(today, REVIEW_DAYS[0]) };
  if (prev && prev.dueOn > today) return { box: prev.box, dueOn: prev.dueOn };
  const box = Math.min((prev?.box ?? 1) + 1, REVIEW_DAYS.length);
  return { box, dueOn: addDays(today, REVIEW_DAYS[box - 1]) };
}

/** A miss earns nothing and costs nothing: points already earned are never taken away. */
export function pointsFor(a: {
  isCorrect: boolean;
  attempt: number;
  hinted: boolean;
  combo: number;
}): number {
  if (!a.isCorrect) return 0;
  if (a.attempt > 1) return 3;
  return (a.hinted ? 5 : 10) + 2 * Math.min(a.combo - 1, 5);
}

export function starsFor(mistakes: number, hints: number): 1 | 2 | 3 {
  const slips = mistakes + hints;
  return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}

export const STAR_BONUS = { 1: 5, 2: 10, 3: 20 } as const;

/** Level n starts at 50·n·(n−1) points: 0, 100, 300, 600, 1000… */
const levelStart = (level: number) => 50 * level * (level - 1);

export function levelFor(points: number) {
  let level = 1;
  while (points >= levelStart(level + 1)) level++;
  const from = levelStart(level);
  const size = levelStart(level + 1) - from;
  return { level, into: points - from, size, toNext: size - (points - from) };
}

export type BadgeFacts = {
  rounds: number;
  perfectRounds: number;
  bestCombo: number;
  correct: number;
  recovered: number;
  strongSurahs: number;
  daysThisMonth: number;
};

export type Badge = { id: string; name: string; how: string; now: number; goal: number };

/**
 * Badges are derived from history every time, never stored, so they cannot disagree with
 * it. They describe practice. None of them comments on faith or character.
 */
export function badgesFor(f: BadgeFacts): Badge[] {
  return [
    { id: "first", name: "Langkah pertama", how: "Selesaikan 1 putaran", now: f.rounds, goal: 1 },
    { id: "perfect", name: "Tanpa salah", how: "Raih 3 bintang", now: f.perfectRounds, goal: 1 },
    { id: "combo", name: "Kombo 10", how: "10 jawaban benar beruntun", now: f.bestCombo, goal: 10 },
    { id: "recover", name: "Tidak tertukar lagi", how: "Kuasai 5 soal yang pernah salah", now: f.recovered, goal: 5 },
    { id: "hundred", name: "Seratus benar", how: "Jawab 100 soal dengan benar", now: f.correct, goal: 100 },
    { id: "surah", name: "Lentera penuh", how: "Kuasai semua soal satu surah", now: f.strongSurahs, goal: 1 },
    { id: "days", name: "Sepuluh hari", how: "Main 10 hari dalam sebulan", now: f.daysThisMonth, goal: 10 },
  ];
}
