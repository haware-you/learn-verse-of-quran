/**
 * Theme colour + icon tokens.
 *
 * Colour lives here and in the theme JSON as a TOKEN, never as a hex in a component.
 * The actual values are CSS custom properties defined in globals.css, so a theme can be
 * recoloured by editing one line of CSS.
 *
 * Accessibility rule enforced across the UI: twelve hues is past the point where colour
 * alone reads reliably, and roughly 8% of men have some form of colour vision deficiency.
 * A theme is therefore ALWAYS rendered with its icon and its name alongside the colour.
 * `akhirah` (cool, dark) and `sabr` (warm, mid) are both near-neutral and separate by
 * temperature and value rather than hue — which is exactly why they need their icons.
 */

export const THEME_COLORS = [
  "indigo",
  "sky",
  "amber",
  "violet",
  "rose",
  "teal",
  "slate",
  "emerald",
  "stone",
  "orange",
  "fuchsia",
  "lime",
] as const;

export type ThemeColor = (typeof THEME_COLORS)[number];

export const THEME_ICONS = [
  "scale",
  "stars",
  "book-open",
  "sun",
  "handshake",
  "coins",
  "hourglass",
  "hands",
  "mountain",
  "megaphone",
  "home",
  "sprout",
] as const;

export type ThemeIcon = (typeof THEME_ICONS)[number];

/** Canonical display order of the twelve launch themes. */
export const THEME_ORDER = [
  "ahkam",
  "kawniyyah",
  "qasas",
  "aqidah",
  "akhlaq",
  "muamalah",
  "akhirah",
  "dua",
  "sabr",
  "dakwah",
  "family",
  "tazkiyah",
] as const;

export type ThemeId = (typeof THEME_ORDER)[number];

export type ThemeEntry = {
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  /** The single verse the quiz and reflection hang on. Must lie inside the range. */
  focus: number;
  note: string;
};

export type Theme = {
  id: string;
  name_en: string;
  name_id: string;
  description_en: string;
  description_id: string;
  /** Where the list came from, and the boundary decision that defines this theme. */
  source_note: string;
  color: ThemeColor;
  icon: ThemeIcon;
  entries: ThemeEntry[];
};
