const OPEN_TANWEEN: Record<string, string> = { "\u0657": "\u08F0", "\u065E": "\u08F1", "\u0656": "\u08F2" };

/**
 * The source stores open tanween the way the King Fahd Complex's older fonts expect it, under
 * three code points that mean other marks in Unicode. Amiri follows Unicode, so dhammatain came
 * out looking like a percent sign. Same marks, standard code points: no reading changes.
 */
export function standardTanween(s: string): string {
  return s.replace(/[\u0656\u0657\u065E]/g, (c) => OPEN_TANWEEN[c]);
}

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
