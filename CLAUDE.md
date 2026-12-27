# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-user Qur'an study app. You pick a theme, it serves you a passage you haven't
seen, and walks you through five stages: read it, work out the roots of two or three
words, write why those words were chosen, research the occasion of revelation, then
re-explain the passage in three parts. Only after you have written your own answer does
it reveal the lexicon entry, the asbab, and the tafsir — and optionally an AI critique of
what you wrote.

Next.js 16 (App Router, RSC + server actions), React 19, Drizzle + Postgres, Tailwind 4.

## Commands

```bash
npm run db:init      # REQUIRED before first `npm run dev` — applies migrations + creates the local user
npm run dev          # http://localhost:3000  (prefer the `ayah-study` preview config in .claude/launch.json)
npm run verify       # end-to-end check of the study loop against a real DB, no browser
npm run typecheck
npm run lint
npm run build:data   # re-derive everything in data/ from upstream sources (slow, network)
```

`npm run verify` is the test suite — there is no test runner. It is destructive: it
**truncates every table** before running. Never point it at a database with real study
history. To run one area, edit the numbered sections in [scripts/verify.ts](scripts/verify.ts);
they are plain sequential blocks, not registered tests.

## Two databases, one dialect

[src/lib/db/index.ts](src/lib/db/index.ts) picks a driver from `DATABASE_URL`:

- **set** → `postgres.js` over TCP (Neon, Docker, Supabase). Production path.
- **unset** → PGlite, real Postgres compiled to WASM, in-process against `data/.pglite`.

This is not a dev/prod dialect split — PGlite is genuine Postgres, so SQL and semantics are
identical. Swapping either driver is a change to that one file.

**Migrations never run from the request path.** PGlite is single-writer and Next spawns
several workers, which deadlocks on the data directory. Schema setup happens only in
`npm run db:init`. If you add a migration, `npm run db:generate` then `npm run db:init`.

## Multi-user from day one, single-user today

Every user-owned table carries `user_id`, and every query in [src/lib/queries.ts](src/lib/queries.ts)
takes a `userId` argument. The current user is hardcoded in exactly one place —
`getCurrentUserId()` in [src/lib/auth.ts](src/lib/auth.ts). Wiring real auth means
replacing that function body; nothing else changes and no data migrates. Preserve this
property when adding features: do not introduce a query that infers the user implicitly.

The study table is `study_sessions`, not `sessions`, so an auth library can later claim
`sessions` for itself without colliding.

## Reveal discipline

The whole exercise collapses if answers ship with the page. Root definitions, asbab, and
tafsir are returned by **server actions after a stage is submitted**
([src/app/actions.ts](src/app/actions.ts)) and are never part of the initial page payload,
where they would sit readable in the HTML source. Keep new reveal content on that path.

Grading is likewise server-side and deterministic — `checkRoot` in
[src/lib/quiz.ts](src/lib/quiz.ts) normalises Arabic (diacritics stripped, hamza carriers
collapsed, Buckwalter Latin accepted) and compares strings. No model decides correctness.
Answers are re-derived from source morphology rather than trusted from the client.

## Content pipeline

Everything under `data/` is prebuilt and read from disk at request time via
[src/lib/content.ts](src/lib/content.ts) — **no network call happens while serving**. The
build scripts each document their upstream source and its licence in a header comment;
read that header before touching one. `data/quran`, `data/morphology`, `data/roots` and
`data/themes` are committed; `data/tafsir`, `data/.cache` and `data/.pglite` are gitignored
and must be regenerated locally (`npm run data:tafsir` is resumable and records known-404s).

Two provenance rules that are load-bearing, not stylistic:

- **`lane` vs `machineSummary` on a root record are never merged.** 81% of roots have a
  verbatim Lane's Lexicon entry; the other 19% have none, and `machineSummary` is
  machine-generated for nearly all roots including those. The UI must label the second as
  machine-generated and must never present it as lexicography.
- **Theme ranges are validated, not trusted.** `npm run validate:themes` checks each
  `focus` lies inside its own range and each `ayahEnd` is within the surah. A bad range
  renders a plausible-looking wrong passage, so it is invisible without this check. It runs
  as part of `build:data`; run it after editing any file in `data/themes/`.

## Themes and selection

Twelve themes are planned ([THEME_ORDER](src/lib/theme-tokens.ts)); **8 of the 12 JSON
files exist so far** — `akhlaq`, `sabr`, `dakwah`, `family`, `tazkiyah` are partially
outstanding. Themes deliberately overlap: the same passage under a different theme is a
different lens, so duplicates *across* theme files are intentional and duplicates *within*
one are an error.

Because of that overlap, `seen_ayahs` is **theme-independent and keyed on the focus ayah**.
That is what stops a passage arriving from a second theme right after you studied it, and
what lets a genuine repeat be labelled a review naming the theme you last saw it under.
[src/lib/select-ayah.ts](src/lib/select-ayah.ts) drains the unseen pool completely before
anything repeats, then degrades to recency-and-frequency-weighted review rather than
erroring.

Theme colour lives as a **token**, never a hex in a component — values are CSS custom
properties in `globals.css`. Twelve hues is past the point colour alone reads reliably, so
a theme is always rendered with its icon and name alongside the colour.

## Play (`/play`)

A game over Juz 30, separate from the study flow and written in Indonesian. Only Guess
("Tebak") exists: which surah is this verse from, and which verse comes next.

- **[guess.ts](src/lib/play/guess.ts) decides what may be asked.** Verses worded identically
  in two surahs, or followed by different verses in different places, are excluded by
  comparing against the whole Qur'an. Without this a right answer is marked wrong. Verify
  checks the counts (13 and 21).
- **[rules.ts](src/lib/play/rules.ts) is pure**: points, stars, levels, review dates, badges.
- **[queries.ts](src/lib/play/queries.ts) grades in one transaction** with the round locked,
  so a double tap cannot score twice. `play_rounds.items` gives the answers away; only
  `viewStep` output may reach the client.
- Points are stored per answer. Levels and badges are derived, never stored.
- Styles and `--play-*` tokens live in `src/app/play/play.css`, scoped under `.play`.

## The AI call

There is exactly one, in [src/lib/feedback.ts](src/lib/feedback.ts), via the AI SDK
(`generateObject`, Vercel AI Gateway, default `anthropic/claude-sonnet-5`). Three
constraints there are functional:

1. **Grounded** — the model sees the tafsir and asbab excerpts and works only from them;
   every "missed" point must be traceable to a supplied excerpt. It is never asked to
   recall the verse from its own training.
2. **No rulings** — it must not issue fatwa or resolve legal questions, and fills
   `scholarNote` deferring to a scholar instead. This matters most in the `ahkam` theme,
   where a plausible generated ruling would be genuinely harmful.
3. **Not load-bearing** — with no `AI_GATEWAY_API_KEY`, `generateFeedback` returns null;
   on failure it throws. Either way the session still completes and the tafsir is still
   shown. Keep it additive.

## Local database durability

PGlite is single-writer and corrupts if the dev server is killed while it holds
`data/.pglite` — the symptom is a WASM `Aborted()` masking a Postgres
`could not locate a valid checkpoint record` panic, and it takes down `db:init` too.
There is no `pg_resetwal` in PGlite, so recovery needs a real PostgreSQL 18 install.
Set aside the datadir as `data/.pglite.corrupt-<date>` (gitignored) and re-run
`npm run db:init`. Setting `DATABASE_URL` to a real Postgres avoids this entirely.
