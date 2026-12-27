# PRODUCT.md

What this app is, who it is for, and why it works the way it does.

[CLAUDE.md](CLAUDE.md) covers how to build it. This file covers what is being built and what
it is meant to do. When the two disagree about behaviour, CLAUDE.md and the code win.

---

## In one line

A Qur'an study app that makes you write your answer before it shows you the scholarship.

## The problem

Reading tafsir is not the same as understanding a passage, but it feels like it. You read a
translation, read a commentary, nod, and move on — and a week later nothing remains, because
recognition was doing the work that recall was supposed to do. The material was never
difficult; it was never *attempted*.

Everything else compounds that. Study without a structure has no coverage — the same handful
of familiar passages come round again while most of the text goes untouched, and there is no
record of where you have already been. And the tools that have appeared to fill the gap
mostly generate commentary rather than surface it, which in a domain with real rulings is
worse than no tool at all.

## The insight

Make the answer unavailable until an answer has been written.

That single constraint is the product. Every stage asks you to produce something — the root
of a word, why that word was chosen, what the occasion of revelation was, the passage
re-explained in your own words — and only then reveals the lexicon entry, the asbab, and the
tafsir. The gap between what you wrote and what the sources say is the actual lesson, and it
only exists if the writing came first.

This is not a UI convention. Reveal content is fetched by server actions *after* a stage is
submitted, never shipped with the page, because content sitting in the HTML source is content
you have already read.

## Who it is for

Someone studying the Qur'an seriously and alone, who can read Arabic script but works
primarily through translation, and who wants the text to stick rather than to be got through.

Today that is one person. The app is written for one user but structured for many: every
user-owned table carries `user_id` and every query takes a `userId`, with the current user
hardcoded in exactly one function. Opening it up is a change to that function, not a
migration. See [Roadmap](#roadmap).

## What it is not

- **Not a mushaf reader.** It serves short passages under a lens, not the whole text to
  scroll through.
- **Not a fatwa engine.** The AI is explicitly forbidden from issuing rulings or resolving
  legal questions; it defers to a scholar in a dedicated field. This matters most in the
  `ahkam` theme, where a plausible-sounding generated ruling would be actively harmful.
- **Study is not gamified.** There is a streak strip and a passage count because they answer
  "where am I", not because they are meant to be maximised. Nothing is unlocked, ranked, or
  shared. The one exception is `/play`, a separate practice game with points, combos, levels
  and badges. Three limits keep it honest: nothing earned is ever taken away, there are no
  lives or timers that stop practice, and points never appear on a study page.
- **Not social.** No feed, no comparison, no audience for what you write.
- **Not AI-first.** The model is one optional call at the very end. With no API key
  configured it returns nothing and every session still completes with the tafsir intact.

---

## A session, start to finish

**Choosing.** The home page opens on either the session you left unfinished or today's
passage. The daily pick is deterministic — seeded on `userId:date`, so reloading, opening a
second tab, or re-spinning lands on the same ayah. The spin is a reveal animation over an
outcome that was already decided; a free reroll would just be the theme picker with extra
steps. Alternatively you pick a theme directly from the grid and are handed a passage you
have not seen.

**Stage 0 — Read.** The passage appears in Arabic with a translation, the focus ayah marked
inside its range. Nothing is asked yet. The surrounding verses are there because a verse
studied without its neighbours is a verse studied wrong.

**Stage 1 — Roots.** Two or three words from the passage are pulled out and you type the
triliteral root of each. Grading is server-side and deterministic: Arabic is normalised
(diacritics stripped, hamza carriers collapsed), Buckwalter Latin is accepted, and the answer
is re-derived from source morphology rather than trusted from the client. No model decides
whether you were right. On submit, the lexicon entries are revealed — Lane's Lexicon where a
verbatim entry exists, and a clearly labelled machine-generated summary where it does not.
The two are never merged or presented as equivalent.

**Stage 2 — Wording.** You write why those particular words were chosen here, given what the
passage is doing. Then the tafsir excerpt appears.

**Stage 3 — Occasion.** Conditional: it only appears when an asbab record
exists anywhere in the passage range, since an occasion can attach to any verse and not only
the focus. You write what you think the circumstance was; the recorded narration follows.

**Stage 4 — Re-explain.** The passage back in your own words, in three parts — its message,
its wisdom, and its application. This is the stage the whole flow exists to reach.

**After.** The full tafsir is shown. Optionally, an AI critique of what you wrote: grounded
strictly in the tafsir and asbab excerpts supplied to it, so every "you missed this" is
traceable to a real source rather than to the model's memory of the verse. It never rules on
anything. If it fails or is not configured, the session is unaffected.

**Afterwards.** The focus ayah is recorded as seen. That record is *theme-independent* —
themes overlap deliberately, and the same passage under a different lens is a different
exercise, but it should not arrive from a second theme the day after you studied it. When a
genuine repeat does come round, it is labelled a review and names the theme you last saw it
under.

---

## The twelve themes

A theme is a lens, not a category. The same passage can legitimately appear under several,
and does.

| | Theme | Focus |
|---|---|---|
| ✓ | `ahkam` | Rulings and legislation |
| ✓ | `kawniyyah` | Signs in creation |
| ✓ | `qasas` | Narratives of earlier peoples |
| ✓ | `aqidah` | Creed and belief |
| ✓ | `akhlaq` | Character and conduct |
| ✓ | `muamalah` | Dealings between people |
| ✓ | `akhirah` | The hereafter |
| ✓ | `dua` | Supplication |
| ✓ | `sabr` | Patience and endurance |
| — | `dakwah` | Calling to the way |
| — | `family` | Kinship and household |
| — | `tazkiyah` | Purification of the self |

Nine of the twelve are written, carrying **525 passages** between them. The three that remain
are shown on the home page as visible "Coming soon" tiles rather than hidden — a gap you can
see is honest, a gap you cannot see looks like a bug.

Each theme carries a colour token and an icon. The icon and name always travel with the
colour, because twelve hues is past the point where colour alone distinguishes reliably, and
two of the themes separate by temperature rather than hue.

Theme ranges are validated rather than trusted: a bad range renders a plausible-looking wrong
passage, which is invisible without a check that every focus lies inside its own range and
every range lies inside its surah.

## Where the content comes from

Everything is prebuilt and read from disk — Qur'an text, translations, word-level morphology,
root definitions, asbab, tafsir. **No network call happens while serving a page.** Each build
script documents its upstream source and licence in a header, and the app has a Sources page
that says the same thing to the user.

The provenance rule that matters most: 81% of roots have a verbatim Lane's Lexicon entry and
the rest have none. Where there is none, a machine-generated summary stands in — and is
labelled as such, always. Lexicography and generated text are never presented as the same
kind of thing.

---

## Roadmap

*Ordered by what most changes the product. The user did not confirm this ordering — treat it
as inferred from the current gaps and correct it as needed.*

**1. Finish the twelve themes.** `dakwah`, `family`, and `tazkiyah` remain. The set is
advertised as twelve on the home page, and three empty tiles are the most visible incomplete
thing in the app.

**2. Real auth and a hosted deployment.** Replace the body of `getCurrentUserId()`, point
`DATABASE_URL` at hosted Postgres, and the app is multi-user with no schema change and no
data migration. The date handling for the daily pick needs a timezone passed in at that point
— it currently uses the server's local date, which is correct only while there is one user on
one machine.

**3. Spaced repetition.** `seen_ayahs` already records times-seen and last-seen. Today it
drains the unseen pool and then degrades to recency-and-frequency-weighted review. Turning
that into genuine scheduled review is the difference between coverage and retention, which is
the thing this app claims to be about.

**4. Indonesian throughout.** Theme records already carry `name_id` and `description_id`. The
interface itself is still English-only.

---

## Design principles

These are load-bearing. Changing one changes what the product is.

1. **Nothing is revealed before something is written.** New reveal content goes on the
   server-action path, never into the initial page payload.
2. **Grading is deterministic and server-side.** No model decides correctness.
3. **The AI never rules, and is never required.** It works only from supplied excerpts, and
   the app is fully functional without it.
4. **Provenance is visible.** Verbatim lexicography and generated summary are labelled
   differently and never merged.
5. **Data ranges are validated, not trusted.** Wrong content that looks right is the worst
   failure mode available to this app.
6. **Colour is never the only signal.** Icon and name always accompany it.
7. **Gaps are shown, not hidden.**
