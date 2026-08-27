/**
 * Hand-painted 2D backdrop art, one scene per theme.
 *
 * The art is a MOOD, not an illustration of the passage. It sits far behind the text at
 * low opacity and is masked away from the centre column, because the one thing this app
 * cannot trade away is the legibility of scripture — see design.md and the colour rule in
 * globals.css. If a backdrop is ever readable *as a picture* while you are reading the
 * Arabic, it is turned up too high.
 *
 * Two constraints on the artwork itself:
 *
 * 1. **Unpeopled.** No human or animal figures, and above all no depiction of prophets —
 *    that is not a stylistic preference, it is the reason `qasas` is a caravan route and
 *    an empty city wall rather than a scene from the story.
 * 2. **Painterly, not photographic.** Gouache/watercolour register: visible brush, flat
 *    depth, few values. Photographs carry too much detail to survive being a background.
 *
 * Files are optional. A theme with no entry here simply renders no backdrop, so the app
 * is fully functional with `public/theme-art/` empty — drop files in as you source them.
 * See public/theme-art/README.md for the per-theme art brief and sourcing prompts.
 */

import type { ThemeId } from "@/lib/theme-tokens";

/** Art present on disk. Keys absent from this map render no backdrop at all. */
export const THEME_ART: Partial<Record<ThemeId, string>> = {
  // Populate as artwork lands, e.g.:
  // ahkam: "/theme-art/ahkam.webp",
};

/**
 * The CSS value for a theme's backdrop image, or `none` when no art exists yet.
 * Returning `none` rather than a missing URL is what keeps the empty state clean —
 * no broken-image request, no flash of a half-loaded layer.
 */
export function themeArtImage(id: string): string {
  const file = THEME_ART[id as ThemeId];
  return file ? `url("${file}")` : "none";
}
