# Product

**For:** someone memorising or revising any of Juz 26 to 30 who has a few minutes and a phone.

**Job:** find the weak spots in memory (mixed-up surahs, lost sequence, lost word order) and
bring them back until they hold.

## Principles

- **A right answer is never marked wrong.** Verses that would make a question ambiguous are
  not asked. This matters more than having more questions.
- **Gamified, without punishment.** Points, combos, stars, levels and badges. Nothing earned
  is taken away. No lives, no timers, no streak to lose.
- **Private.** Everything is on the device, unless an adult turns on the backup. The Android app works offline.
- **The text is not decoration.** Never struck through, truncated, altered, or used in an
  icon. Rewards describe practice and never comment on faith.
- **A practice tool, not a teacher.** No rulings, no tafsir, no judgement of recitation.

## Built

Tebak (which surah, which verse next), Susun (word order) and Arti (meaning of key words).

- **First launch:** which surahs are memorised, a daily goal, one practice question that is not
  scored, then the first round.
- **Main:** one button that continues or deals the best next round from both games.
- **Jalur:** 48 lanterns from An-Nas backwards. Tapping one plays that surah. No surah is locked.
- **Arti:** all surahs of Juz 30, or one chosen surah. A surah with fewer than five words gets a shorter session.
- **Main web address:** opens the parents' page. Anyone who already plays on that device goes straight to the game at `/index.html`. The Android app always opens the game.
- **Backup:** optional Google sign-in for adults (18+), behind a neutral age question (a child's parent can use their own account), on Android and the web, in Atur and on the first onboarding step.
- **Onboarding:** nickname (optional), known surahs, daily goal, one practice question. The guide uses the name on Home only.
- **Progres:** level, mix-ups, badges. **Atur:** the onboarding answers, changeable.

A lantern fills as its questions are answered right without help. New questions come from
memorised surahs plus the next one on the path. The Qur'an card has no seam, texture or
movement: play happens around the text.

A character guides the player with six expressions. It speaks about the game, never about a
verse, and a miss makes it surprised, never angry. Changing it means replacing the six
pictures in `public/guide/`.

## Colour and movement

Colour runs 60:30:10: denim, felt, then sun and patch. The third share goes to the main action,
what is chosen and what is earned. Every movement or vibration reports something that happened,
and no verse ever moves; only the loose words in Susun react to a tap. Lists arrive one after another (700 ms, 40 ms apart) and buttons lean towards the finger and spring back. A right answer gives off sparks, and a round opens from the button that started it. Vibration can be switched off, and reduced motion is respected.

## Voice

Casual spoken Indonesian: kamu, udah, nggak, aja. A set of questions is a "sesi". Short, plain
sentences, no slogans. The Qur'an text and its translation are never reworded, and the privacy
and source pages stay formal.

## Next

A teacher's check of the 553 Arti words, then the first families' answers. See [docs/PRD.md](docs/PRD.md).

## More detail

[Requirements](docs/PRD.md), [UX flow](docs/UX-FLOW.md), [data](docs/DATA.md),
[design system](docs/DESIGN-SYSTEM.md), [Play Store](docs/PLAY-STORE.md). Update them with the change that makes them untrue.
