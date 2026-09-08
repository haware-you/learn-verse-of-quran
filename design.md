# design.md

Visual direction for Ayah Study, derived from the reading-dashboard reference.

This is a spec, not a wish list — every value below is meant to land in
`src/app/globals.css` as a token or in a component as a Tailwind class. Where it
conflicts with a rule in [CLAUDE.md](CLAUDE.md), CLAUDE.md wins; the conflicts I
already know about are called out in [Constraints](#constraints-the-look-must-not-break).

---

## 1. The idea in one line

A quiet reading room, not a dashboard. Warm paper ground, one serif voice for
headings, near-black for action, a single coral for "where you are" — and the
thing you are studying rendered large enough to be the subject of the page rather
than a row in a table.

The reference earns its calm three ways, and all three are copyable:

1. **A split canvas.** Two warm tones meeting on a hard vertical seam, not a
   card-on-grey layout. Structure comes from the tonal edge, so panels need no borders.
2. **One elevated object.** The passage card floats. Everything else is flat.
   Exactly one element per screen gets elevation.
3. **Serif for nouns, sans for machinery.** Headings, titles and quotes are serif;
   labels, buttons, counts and metadata are small sans. No third voice.

---

## 2. Layout

### 2.1 The shell

```
┌────┬──────────────────────────────────┬─────────────────────────┐
│ 72 │                                  │                         │
│ px │      PRIMARY  (cream --bg)       │   RAIL (--bg-raised)    │
│rail│      ~58% of remaining width     │   380–420px             │
│    │                                  │                         │
└────┴──────────────────────────────────┴─────────────────────────┘
```

- **Icon rail — 72px gutter, 48px card, fixed, full height.** Floats as a rounded card
  (radius 20px) inset 12px from the viewport edge, background `--bg-raised`, no border.
  Holds the wordmark at top and the five nav glyphs. Labels are tooltips on hover but are
  always in the DOM as `sr-only` text. Active item = a filled pill in `--accent` with an
  `--accent-ink` glyph **and** `aria-current="page"` — never colour alone.

- **No topbar.** The reference's search + avatar + bell row is deliberately not built.
  This is a single-user app, so the avatar and notification bell have nothing to show, and
  a search field that searches nothing is worse than no search field. When search earns
  its place (surahs, themes, own journal entries) it goes here per §6.7.
- **The seam is the layout.** Primary column sits on `--bg`, the right rail on
  `--bg-raised`. One `1px` line of `--border` on the seam, nothing else. Do not put a
  border, shadow, or radius on either column.
- **Max width 1440px**, centred, with the cream bleeding to the edges beyond that.
- **Gutters:** 40px inside the primary column, 32px inside the right rail, 32px topbar.
- **Vertical rhythm between sections: 56px.** Between a section header and its content: 20px.

### 2.2 Breakpoints

| Width | Behaviour |
| --- | --- |
| ≥1280px | Full split as drawn. |
| 1024–1279px | Right rail narrows to 340px; cover grid 4→3 up. |
| 768–1023px | Rail unstacks *below* the primary column, full width, seam becomes a horizontal `--border` line. Icon rail stays. |
| <768px | Icon rail becomes a bottom tab bar (5 items, 56px tall, safe-area padded). Hero object scales to 100% width and loses its tilt. Cover grid 2-up. |

The right rail is always secondary content. If a viewport can only show one column,
it shows the primary one.

### 2.3 Page composition

**Home (`/`)** — primary column: greeting → hero passage card → "Continue where you
left off" CTA → Themes grid → Recently studied strip. Right rail: this-week streak
strip → journal timeline (latest reflections) → sources footnote.

**Study (`/study`)** — the split collapses to a single centred column at
`max-width: 720px` on plain `--bg`. Stage work needs no chrome competing with it. The
icon rail stays; the right rail is replaced by the stage progress spine (§6.3).

**Journal / Stats / Sources** — split shell, primary column carries the list or chart,
right rail carries filters and totals.

---

## 3. Colour

Keep every existing token in `globals.css`. Three changes and two additions:

```css
:root {
  /* changed — coral replaces teal as the app accent */
  --accent: #e0625c;          /* was #0d9488 */
  --accent-ink: #ffffff;      /* new — text/glyph on top of --accent */
  --ink: #16130f;             /* new — near-black for primary buttons */

  /* unchanged and still correct: --bg #fbfaf7, --bg-raised #ffffff,
     --bg-sunken #f3f1ec, --fg #1c1917, --fg-muted #57534e,
     --fg-subtle #857f78, --border #e4e0d8, --border-strong #d3cec3 */
}

:root[data-theme="dark"], /* and the prefers-color-scheme block */ {
  --accent: #f0817b;
  --accent-ink: #1a0f0e;
  --ink: #f0ede8;             /* the "near-black" button inverts to near-white */
}
```

**Where `--accent` is allowed:** the active nav pill, the current numeral in a progress
count (`154`/300), a link inside a quote, the active day in the week strip, and focus
rings. That is the whole list. It is a *position* colour, not a brand colour.

**Where `--ink` is allowed:** the single primary button on a page. One per screen.

**Twelve theme hues are untouched** and still live only as `var(--theme-<id>)`. No
component gets a hex — that rule predates this redesign and survives it.

> ⚠️ `--accent: #e0625c` sits close to `--theme-akhlaq: #e11d48`. Never render an accent
> element inside or adjacent to an akhlaq-themed surface — in practice this means the
> theme card's own hover/active state uses its theme token, not `--accent`.

**Dark mode is a real target, not an afterthought.** The reference is light-only; the
translation is: cream → `--bg #17161a`, the seam's tonal contrast comes from
`--bg-raised #201f24`, and the hero shadow becomes a 1px `--border-strong` outline
because shadows do not read on dark grounds.

---

## 4. Type

Two families. `Amiri` stays exactly as it is for Arabic and gains **no** Latin duties.

| Role | Family | Size / line-height | Weight | Colour |
| --- | --- | --- | --- | --- |
| Display (greeting, page title) | Serif display | 48/1.08, tracking −0.02em | 400 | `--fg` |
| Section header | Serif display | 22/1.3 | 400 | `--fg` |
| Card title | Sans | 15/1.35 | 500 | `--fg` |
| Card subtitle | Serif *italic* | 14/1.4 | 400 | `--fg-muted` |
| Body / description | Sans | 14/1.65, max 62ch | 400 | `--fg-muted` |
| Label, nav, button, meta | Sans | 12/1.2, tracking 0.01em | 500 | `--fg-subtle` |
| Numeral (count, streak) | Sans, tabular-nums | 13/1.2 | 600 | `--fg` / `--accent` |
| Quote (journal, feedback) | Serif *italic* | 14/1.55 | 400 | `--fg-muted` |
| Arabic focus | Amiri | **unchanged** — 1.9rem/2.15 | 400 | `--fg` |

**Add one serif display face.** `Inter` stays as the sans. Load via `next/font` beside
Amiri so it is self-hosted too — the no-network-at-runtime property in CLAUDE.md must
hold. Candidates in preference order: **Instrument Serif** (closest to the reference's
high-contrast look), **Fraunces** (`opsz` axis, more range), **Newsreader**.

```ts
// src/app/layout.tsx — alongside the existing inter/amiri
const display = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-display", display: "swap" });
```

```css
@theme inline {
  --font-display: var(--font-instrument-serif), Georgia, serif;
}
```

Greeting is two lines with a hard break, the name on its own line. That break is the
whole reason the hero reads as editorial rather than as an app header — keep it.

---

## 5. Surfaces, radius, shadow, motion

- **Radius:** rail card and right-rail modules 20px · panels and hero card 16px · buttons
  and pills full (999px) · passage covers and thumbnails 6px · avatars full.
- **Elevation — one per screen.** The hero object gets
  `box-shadow: 0 24px 48px -12px rgb(28 25 23 / 0.18), 0 4px 12px -4px rgb(28 25 23 / 0.08)`.
  Everything else is flat: separation comes from the `--bg` / `--bg-raised` / `--bg-sunken`
  triad, plus `--border` hairlines. **No card gets a border *and* a shadow.**
- **No 3D.** The reference's book is a photograph of the content itself. Ours cannot be:
  the ayah has to stay selectable text in Amiri at the app's contrast and leading, which
  rules out rendering it onto a tilted plane or a WebGL texture. A 3D object that does not
  carry the verse is decoration competing with it, so the hero is a flat paper card.
- **Motion budget:** 150ms `ease-out` for hover/colour, 220ms for enter. Nothing moves on
  scroll, nothing parallaxes, nothing auto-plays. The existing
  `prefers-reduced-motion` block already zeroes these — it stays.
- **Hover states:** covers lift 2px and deepen shadow slightly; list rows take
  `--bg-sunken`; nav glyphs go `--fg-subtle` → `--fg`. No colour flashes.

---

## 6. Components

### 6.1 Hero passage card (home)

Greeting above; below it a two-column block. Left: the passage as a **paper card** —
`--paper`, 16px radius, the one hero shadow, ~40px internal padding, theme attribution
and ayah reference in a small caps label, Arabic in Amiri, translation below a hairline.
Right: surah name in display serif with its English meaning in serif italic,
`0 / 5 stages` with the current numeral in `--accent`, the stage spine, and the primary
button.

**The card shows the focus ayah only.** A passage can run to a dozen verses and an
unbounded card would push the rest of the page off screen — so the label names the verse
actually on screen (`20:53`), and the surrounding range is stated in a separate line
rather than implied by a reference that does not match the text beneath it.

The hero continues an in-progress session when one exists, and otherwise offers today's
daily passage.

Only Arabic + translation live in this card. **No root definitions, no asbab, no tafsir.**

### 6.2 Theme card grid

4-up at ≥1280px, 20px gap. Each card is a portrait 3:4 tile on `--bg-raised` with a 6px
radius and a flat theme-tinted ground (`color-mix(in oklch, var(--theme-color) 12%, var(--bg-raised))`)
carrying the theme's lucide icon at 32px in the full theme colour. Title in sans below the
tile, count in serif italic (`31 passages · 12 seen`).

Icon + name + colour always travel together — twelve hues cannot be told apart by colour
alone, which is why the tile is never just a swatch.

Unbuilt themes (`akhlaq`, `sabr`, `dakwah`, `family`, `tazkiyah` are partial) render at
50% opacity with a "coming soon" label rather than being hidden. A visible gap is honest;
a hidden one looks like a bug.

### 6.3 Stage spine (study page)

Replaces the reference's "Schedule Reading" week strip on `/study`. Five stops stacked
vertically, each a 24px dot connected by a 1px `--border` line:

- **done** — filled `--theme-color`, white check glyph
- **current** — ring in `--theme-color`, 2px, hollow centre, label in `--fg` 500
- **locked** — hollow `--border-strong`, label in `--fg-subtle`

The spine is the only place stage progress is shown; do not also add a percentage bar.

### 6.4 Week strip (home rail)

Seven columns, `Sun`–`Sat` labels in 12px `--fg-subtle`, dates in tabular numerals.
Today = a filled `--bg-sunken` rounded-rect (12px) with the numeral in `--accent`.
Days you studied get a 4px dot beneath in the theme colour of that day's session.

### 6.5 Journal timeline (home rail)

Left-aligned vertical hairline with 32px avatars — but this is a single-user app, so the
avatar slot carries the **theme icon** instead of a face. Each entry: theme name in sans
500, the reflection excerpt in serif italic clamped to 3 lines, a coral link to the
passage (`Al-Baqarah 2:255`), and a relative timestamp in `--fg-subtle` right-aligned.

### 6.6 Buttons

- **Primary:** `--ink` fill, `--bg` text, full pill, 40px tall, 20px horizontal padding,
  13px 500 sans, trailing `↗` (`ArrowUpRight`, 14px) when it navigates away. One per screen.
- **Secondary:** transparent, 1px `--border-strong`, `--fg` text, same metrics.
- **Ghost icon:** 36px square, radius 10px, glyph `--fg-subtle` → `--fg` on hover,
  `--bg-sunken` background on hover.
- **Overflow:** the reference's `⋯` in the corner of each section — 24px hit target,
  `--fg-subtle`. Use it only where there is a real menu; do not decorate with it.

### 6.7 Search (topbar)

Borderless, 40px tall, 16px magnifier glyph in `--fg-subtle`, placeholder in `--fg-subtle`,
transparent until focus, then `--bg-sunken` fill and the standard focus ring. Searches
surahs, themes, and your own journal entries.

---

## 7. Constraints the look must not break

These come from [CLAUDE.md](CLAUDE.md) and are load-bearing, not stylistic:

1. **Reveal discipline.** Lexicon, asbab and tafsir arrive from server actions after a
   stage is submitted. No hero card, tooltip, skeleton, or hover preview may carry them
   into the initial payload — a beautiful spoiler is still a spoiler.
2. **`lane` vs `machineSummary` stay visually distinct.** A verbatim Lane's entry renders
   as body serif on `--bg-raised`. A `machineSummary` renders on `--bg-sunken` with a
   persistent "machine-generated" chip in `--fg-subtle`. They never share a card style,
   and the chip is never a dismissible tooltip.
3. **Colour never carries meaning alone.** Theme = icon + name + colour. Stage state =
   shape + label + colour. Correct/incorrect = glyph + word + colour.
4. **Arabic legibility outranks composition.** Never a saturated ground behind Arabic or
   translation, never below 1.9rem for the focus ayah, never a tint that drops contrast
   under 7:1. The `.arabic` line-height of 2.15 exists for diacritics — do not tighten it
   to make a card fit.
5. **The AI critique is additive.** It renders as a distinct bordered panel *below* the
   revealed tafsir, clearly attributed, and the page must look complete and correct when
   it is absent (no `AI_GATEWAY_API_KEY`). No layout may reserve a hole for it.
6. **Focus rings survive.** The existing `outline: 2px solid var(--accent); outline-offset: 2px`
   applies everywhere, including on the hero card and cover tiles.

---

## 8. Build status

Done:

1. ✅ Tokens — `--accent`, `--accent-ink`, `--ink`, `--ink-fg`, `--paper` in all three
   colour blocks of [globals.css](src/app/globals.css).
2. ✅ Instrument Serif wired through `next/font` + `@theme inline`, self-hosted alongside
   Amiri and Inter.
3. ✅ Shell — [shell.tsx](src/components/shell.tsx) icon rail (desktop) / tab bar (mobile),
   [canvas.tsx](src/components/canvas.tsx) `SplitCanvas` · `FocusCanvas` · `WideCanvas`.
4. ✅ Home rebuilt — [page.tsx](src/app/page.tsx): greeting → hero → theme grid, with the
   week strip and journal timeline in the rail.
5. ✅ Study drops the split for a centred 720px column
   ([study/layout.tsx](src/app/study/layout.tsx)); Journal, Stats, Sources take
   `WideCanvas` via their own route layouts.
6. ✅ Dark mode verified in-browser; the hero swaps its shadow for a `--border-strong` edge.

Outstanding:

- Study, Journal, Stats and Sources are correctly *contained* but their internals are
  still the pre-redesign styling — they have not had the type scale, section headers or
  flat-surface rules applied.
- Search (§6.7) is unbuilt on purpose — see §2.1.
- Theme tiles use a 12% tint of the theme colour. At four-up on a cream ground they read
  pale; worth revisiting against the reference's saturated book covers.
