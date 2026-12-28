/**
 * The backup uses Google sign-in, which is not meant for children, so it asks for an age
 * first. Google Play calls this a neutral age screen: a free field, nothing preset, and no
 * hint about which answer opens it. The age is never stored or sent, only what it led to.
 */
export const ADULT = 18;
/** After a "no", the question stays closed for a while, so it cannot simply be answered again. */
export const CLOSED_MS = 24 * 60 * 60 * 1000;
const OLDEST = 120;

export type AgeAnswer = "adult" | "minor" | "invalid";
/** What the phone remembers. Null: not asked yet. */
export type AgeMemory = { answer: "adult" } | { answer: "minor"; until: number } | null;

export function checkAge(age: number): AgeAnswer {
  if (!Number.isInteger(age) || age < 1 || age > OLDEST) return "invalid";
  return age >= ADULT ? "adult" : "minor";
}

export const isAdult = (m: AgeMemory) => m?.answer === "adult";
export const isClosed = (m: AgeMemory, now: number) => m?.answer === "minor" && now < m.until;
