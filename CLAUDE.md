# CLAUDE.md

MurajaahKu: an offline game for Juz 29 and 30. Astro 7 shell, one React island, Capacitor for Android.
The game needs no server. An optional Google backup (Android only) uses Firebase.

## Commands

```bash
npm run dev        # http://localhost:4321
npm test           # vitest: question pool, scoring, reviews, saved state
npm run check      # astro check (types)
npm run content    # rebuild src/data/content.json after touching scripts/build-content.ts
npm run android    # astro build + cap sync, then build in android/ with Gradle
```

Node 24 is required (Capacitor CLI).

## Layout

- `scripts/build-content.ts` decides what may be asked and writes `src/data/content.json`.
- `src/lib/rules.ts`: points, stars, levels, review dates, badges.
- `src/lib/game.ts`: the engine. Pure functions from one `GameState` to the next.
- `src/lib/storage.ts`: loads and saves that state with Capacitor Preferences.
- `src/lib/backup.ts`: the optional backup's rules. `cloud.ts` is the database over REST,
  `account.ts` is Google sign-in, `useBackup.ts` connects them to the screens.
- `firestore.rules`: who may read a backup. Publishing it is a manual step in the console.
- `src/components/`: `App` holds state and moves between the onboarding, four tabs, the round
  and the result. `Tabs` is the floating notch. `Setup` is shared by onboarding and settings.
- `data/arti.txt`: the words of the Arti game. Every meaning is copied from the Kemenag translation of its own verse, and the content build refuses any other. Arti stays out of mixed rounds and lanterns.
- `src/styles/desktop.css`: the layout from 1024px wide (sidebar, two columns) and mouse hover. Phones never use it.
- `src/styles/app.css`: all design tokens. One theme for day and night. Never animate, seam or
  strike through Qur'an text.

## Rules that are easy to break

- **Ambiguous verses are excluded by comparing against all 114 surahs**, not only these two.
  That is why `data/quran` is complete although 48 files ship. Tests pin the counts per juz (13 and
  21 for Juz 30). Without this, a right answer is marked wrong.
- **Never alter the Arabic or the translation.** QuranEnc's terms forbid it. No
  strike-through on scripture either.
- **Puzzle answers are compared as text**, so either copy of a repeated word fits.
- **`GameState` is on people's phones.** Change its shape only with a new `v` and a
  migration in `parseState`. Anything unreadable is kept aside, not overwritten.
- **Links between pages need `.html`.** Capacitor answers extensionless paths with the home
  page, so `/privasi` works on the web and breaks in the app.
- **Children use this app.** Sign-in stays behind the age question in `src/lib/age.ts`: nothing
  preset, no hint about the age needed, the age never stored. No analytics or ads.
- **The game never waits for the backup**, and two different histories are never merged or
  silently replaced: the player chooses. Every write names the revision it replaces.
- **`appId` is permanent** after the first store upload.
- Never commit a keystore or `android/keystore.properties`.
- Colours are tokens in `src/styles/app.css`. Colour is never the only signal.
- UI text is Indonesian; code and docs are English.

The former Next.js study app is on the `archive/nextjs-study-app` branch.
