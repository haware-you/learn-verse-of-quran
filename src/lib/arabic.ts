/** Letters only: vowel and pause marks dropped, alef and ya variants collapsed. */
export function plainArabic(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED\u08D0-\u08FF]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}
