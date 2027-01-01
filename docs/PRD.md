# MurajaahKu: product requirements

Describes version 0.22.0, 1 January 2027. The short version of the principles is in
[PRODUCT.md](../PRODUCT.md). Related: [UX flow](UX-FLOW.md), [data](DATA.md),
[design system](DESIGN-SYSTEM.md), [Play Store](PLAY-STORE.md).

## 1. What it is

A game for revising Juz 26 to 30, in casual Indonesian. One session is five short questions.
It is free, has no ads, needs no account, and keeps progress on the device.

| Where | Status |
|---|---|
| Website, `murajaahku.vercel.app` | Live |
| Android app, `com.haqstudio.murajaahku` | Test builds only. Google Play is on hold |
| iPhone app | Later |

## 2. Who it is for

- **Player:** someone memorising or revising any of Juz 26 to 30, children included.
- **Parent:** someone whose child gets bored during murajaah. The launch page speaks to them.

**Job:** find the weak spots (mixed-up surahs, lost sequence, lost word order, forgotten key
words) and bring them back until they hold.

## 3. The three games

| Game | Question | Content | Where |
|---|---|---|---|
| **Tebak** | "Ini surah apa?" with 4 surahs | 1,578 questions | Main, Jalur (see note) |
| | "Ayat berikutnya yang mana?" with 4 verses | 1,384 questions | Main, Jalur |
| **Susun** | Put the words of one verse in order | 1,124 questions | Main, Jalur |
| **Arti** | Meaning of one key word, with 4 meanings | 553 words, Juz 30 only | Its own tab |

Together: 69 surahs, 1,726 verses, 4,086 verse questions and 553 word questions.

Note: "Ini surah apa?" is never asked after the player picked a surah, because it would answer
itself. Arti is never mixed into the other games and doesn't fill lanterns.

### Rules that protect the player from a wrong "wrong"

1. A verse that also appears word for word in another surah is left out of "Ini surah apa?".
2. A verse that is followed by different verses in different places is left out of "Ayat berikutnya".
3. Both are checked against the whole Qur'an, not only Juz 26 to 30.
4. In Susun, a repeated word is right in either place.
5. In Arti, words close in meaning are never offered against each other.

### Length limits

- Susun: verses of 3 to 8 words.
- Tebak: verses of up to 21 words. The next verse may have up to 14, except in Juz 30 and surahs 57 to 66, where it may have 21.

## 4. A session

- Five questions. Fewer when a surah has fewer: Al-'Asr in the verse games, and Al-Kafirun (2),
  Al-Falaq (4) and At-Tin (4) in Arti.
- A missed question returns once, at the end of the same session.
- Three hints. In Tebak a hint removes two options, in Susun it places the next word. Arti
  works like Tebak.
- No timer and no lives.
- Leaving keeps the session. Starting a different one drops only the questions not yet asked.

**What gets asked, in order:** reviews that are due, then new questions, then free practice.
New questions come from the surahs the player chose plus the next one on the path. Sessions never
leave the juz those surahs are in, so "Juz 29 saja" never asks about Juz 30, not even for a review. With
nothing memorised, they come from the first five surahs, starting at An-Nas.

## 5. Rewards

| Reward | Rule |
|---|---|
| Points | 10 for a right first try, 5 with a hint, 3 on the second try, plus a combo bonus of up to 10 |
| Stars | 3 with no slips, 2 with one or two, 1 with more. A slip is a miss or a hint. Bonus 20, 10 or 5 points |
| Level | Starts at 0, 100, 300, 600, 1,000 points and so on |
| Lantern | One per surah. Gains light when a question is answered right, first try, no hint |
| Badges | 7, worked out from history |
| Daily goal | 1, 3 or 5 sessions, chosen by the player |

Points are never taken away. There is no streak that resets: the app shows days played this month.

## 6. Reviews

A right answer moves a question up one box (a new one goes straight to box 2), a miss or a hint sends it back to box 1.

| Box | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Returns after | 1 day | 3 days | 7 days | 14 days | 30 days |

Practising before the due date never moves a question up. From box 3 a question counts as strong.

## 7. Backup

Optional Google sign-in, for adults (18+), on Android and the web. An age question comes first.
The age itself is not stored. Under 18, everything except the backup works, and a parent can sign in with the parent's own
account. After sessions 1, 5, 20, 40 and so on, a player without a backup is told that progress
is only on this device. Details: [data](DATA.md).

**Reminder, Android only.** Off until switched on in Atur. At most one a day, at a chosen time,
none on a day already played. Made by the phone itself. Known limits: it can come up to about an
hour late, some phones stop it to save battery, and it ends after 14 days without opening the app.

**Updates, Android app from the website only.** The app finds, downloads and hands over a new
version; the person confirms in Android's own screen. It cannot be silent. The Google Play edition
does not contain this, because Google Play forbids it.

## 8. Requirements that always hold

1. The Qur'an text and the Kemenag translation are never changed, cut or animated beyond a fade.
2. Rewards describe practice. They never comment on faith.
3. The game works without an account. The Android app also works without internet. The website
   needs internet to open.
4. No ads and no analytics.
5. It is a practice tool. It gives no rulings or tafsir and doesn't judge recitation.

## 9. Risks, most serious first

1. **The 553 word meanings have not been checked by a teacher.** Each one is copied from the
   Kemenag translation of its own verse, but matching it to the Arabic word was done by the maker.
2. **The main promise is untested.** Nobody has yet shown that children are less bored or come
   back for a second session.
3. **Recognising is easier than reciting.** A player can do well here and still not be able to
   recite. The app needs a teacher or parent beside it.
4. **Children and accounts.** Google Play's Families policy was read. Indonesia's PP 17/2025 has
   not been checked by a lawyer.

## 10. How to know it works

These targets are a judgement, not research. There is no analytics, so ask the players.

| Question | Target for the first 5 families |
|---|---|
| Did the child want a second session? | 3 of 5 |
| Could they start without help? | 4 of 5 |
| Still playing after 14 days? | 2 of 5 |

## 11. Evidence behind the rules

| Rule | Evidence | Confidence |
|---|---|---|
| Test yourself instead of rereading | [McDermott 2020](https://consensus.app/papers/details/w:29709dc2-24c1-4468-b7bf-8d88b757694f/), review | High |
| Always show the right answer | [Butler & Roediger 2008](https://consensus.app/papers/details/w:f2c011a4-e8cd-48e3-8634-526a17632415/) | High |
| Wrong options must be plausible | [Little et al. 2014](https://consensus.app/papers/details/w:491aacd8-f5a0-4678-9ac5-10824ca82bd8/) | Medium |
| Space out the reviews | [Butowska et al. 2024](https://consensus.app/papers/details/w:662821e3-93c5-4774-80bc-a71332f839f2/) | High for spacing. The exact days are a convention |

Only the abstracts were read. None of these studies tested Qur'an memorisation.

## 12. Changed since the first plan

| First plan | Now | Why |
|---|---|---|
| A `/play` section in the study app | A separate app | Aimed at Google Play |
| Juz 30 only | Juz 26 to 30 | Juz 29 asked for after 0.6, Juz 26 to 28 after 0.22 |
| Meanings for surahs 105 to 114, 103 words | All of Juz 30, 553 words | Kemenag's own wording could be used |
| Puzzle rejects a wrong word at once | Place every word, then check | Tests the whole verse instead of guess and tap |
| Two difficulty levels | One | Hints do that job |
| No character, no Android app, no sign-in | All three exist | Asked for along the way |

## 13. Not built

Arti for Juz 26 to 29, recitation audio, sound effects, other juz, several players on one device,
leaderboards, a website that opens without internet.
