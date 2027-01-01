# MurajaahKu

A game for practising Juz 29 and 30: guess the surah, guess the next verse, put the words of a
verse in order, and learn key words of Juz 30. Play it at [murajaahku.vercel.app](https://murajaahku.vercel.app). In Indonesian. No ads, and no account needed: Google sign-in is only for an optional backup.

Built with Astro and React, packaged for Android with Capacitor. iOS is planned.

```bash
npm install
npm run dev       # http://localhost:4321
npm test          # the game rules
npm run check     # types
npm run android   # builds the site and copies it into android/
```

Needs Node 24. Building the Android app also needs Android Studio. Publishing steps are in
[docs/PLAY-STORE.md](docs/PLAY-STORE.md).

How it works: [requirements](docs/PRD.md), [UX flow](docs/UX-FLOW.md), [data](docs/DATA.md),
[design system](docs/DESIGN-SYSTEM.md).

## The earlier app

The Next.js study app (themes, roots, asbab, tafsir, reflections) is complete on the
[`archive/nextjs-study-app`](https://github.com/haware-you/learn-verse-of-quran/tree/archive/nextjs-study-app)
branch.

## Sources and licences

Code and design: © 2026 Haq Studio, all rights reserved. Versions up to 0.21.0 were MIT. See
[LICENSE](LICENSE). Qur'an text and translation: [quran-json](https://github.com/risan/quran-json)
3.1.2, CC BY-SA 4.0, with Arabic from The Noble Qur'an Encyclopedia and the Indonesian
translation from Kemenag. Fonts: Amiri, Unbounded and Albert Sans, SIL OFL 1.1.
