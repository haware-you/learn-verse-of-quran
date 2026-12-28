/**
 * The backup uses Google sign-in, which is not meant for children, so it asks for a date of
 * birth first. Google Play calls this a neutral age screen: nothing preset, and no hint about
 * which answer opens it. The date itself is never stored or sent, only what it led to.
 */
export const ADULT = 18;
/** After a "no", the question stays closed for a while, so it cannot simply be answered again. */
export const CLOSED_MS = 24 * 60 * 60 * 1000;
const OLDEST = 120;

export type Birth = { day: number; month: number; year: number };
export type AgeAnswer = "adult" | "minor" | "invalid";
/** What the phone remembers. Null: not asked yet. */
export type AgeMemory = { answer: "adult" } | { answer: "minor"; until: number } | null;

export function checkAge({ day, month, year }: Birth, today: Date): AgeAnswer {
  if (![day, month, year].every(Number.isInteger) || year < 1000) return "invalid";
  const born = new Date(year, month - 1, day);
  const real = born.getFullYear() === year && born.getMonth() === month - 1 && born.getDate() === day;
  if (!real || born > today || year < today.getFullYear() - OLDEST) return "invalid";
  // Born on 29 February: the birthday counts from 1 March in other years.
  return new Date(year + ADULT, month - 1, day) <= today ? "adult" : "minor";
}

export const isAdult = (m: AgeMemory) => m?.answer === "adult";
export const isClosed = (m: AgeMemory, now: number) => m?.answer === "minor" && now < m.until;
