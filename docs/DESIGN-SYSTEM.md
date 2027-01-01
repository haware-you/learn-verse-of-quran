# MurajaahKu: design system

Describes version 0.21.0. The values live in `src/styles/app.css`. If this file and the code
disagree, the code is right. Desktop: `desktop.css`. Launch page: `kenalan.css`.

## 1. Direction

**Stitched lanterns on denim.** Lanterns, patches and seams are the game. The Qur'an card is a
plain sheet with none of that on it, and it never moves.

There is one theme for day and night. A guide with six expressions talks about the game only.

## 2. Colour, 60:30:10

| Share | Token | Value | Used for |
|---|---|---|---|
| 60 | `--denim` | `#3b4f80` | Ground |
| | `--denim-deep` | `#2b3a63` | Resting panels |
| 30 | `--felt` / `--felt-edge` | `#f3ead7` / `#cdbf9f` | Cards, options, tab bar |
| | `--sheet` | `#fffdf8` | The Qur'an card, input fields |
| 10 | `--sun` / `--sun-edge` | `#f5b83d` / `#b97e12` | Main action, chosen, earned |
| | `--patch` / `--patch-edge` | `#cb3b30` / `#8f241c` | Current tab, current surah |
| Text | `--ink`, `--muted` | `#22305a`, `#56608a` | On felt and sheet |
| | `--on-denim`, `--on-denim-soft` | `#ffffff`, `#d6def2` | On denim |
| Answers | `--ok` / `--ok-soft` | `#1c6b41` / `#d9f0dd` | Right, and nothing else |
| | `--no` / `--no-soft` | `#a52a21` / `#fbdfd9` | Not yet right, and nothing else |

Calculated contrast (4.5:1 is the WCAG AA minimum for normal text):

| Pair | Ratio |
|---|---|
| Ink on sheet | 12.61 |
| Ink on felt | 10.72 |
| White on denim | 8.03 |
| Ink on sun | 7.21 |
| Muted on felt | 5.11 |
| White on patch | 4.99 |
| Sun on denim, the lowest | 4.51 |

Never use colour alone: right, wrong and chosen also have an icon.

## 3. Type

| Role | Font | Size / line height |
|---|---|---|
| Screen title | Unbounded 700 | 24px / 1.25 (21px under 360px wide) |
| Section title | Unbounded 700 | 17px / 1.25 |
| Main button | Unbounded 700 | 16px |
| Option | Albert Sans 600 | 18px |
| Body | Albert Sans 400 | 16px / 1.5 |
| Small | Albert Sans 400 | 14px |
| Verse | Amiri 400 | 31px / 2.15, then 27px, then 24px |
| Verse as an option | Amiri 400 | 24px / 1.9, then 21px, then 19px |

- A verse gets smaller from 8 words and again from 12. Options in one question share one size,
  so size never hints at the answer.
- Never tighten, bold, letter-space or italicise Arabic. 19px is the floor.
- Every Arabic element has `lang="ar"` and runs right to left.

## 4. Shape and space

- Screen: up to 520px wide, 20px side margins. Desktop from 1024px has a sidebar.
- Corners: cards 24px, sheet and main button 20px, field and bubble 18px.
- Space: 8, 12, 16, 32px. Sections are 32px apart, a title 12px above its content.
- Touch targets: main button and field 60px high, answers 64px, lantern 88 by 104px.
- A dashed seam marks the main button and important cards. Never put it on the Qur'an card.

## 5. Components

| Component | Notes |
|---|---|
| `.btn` | Yellow. **One per screen** |
| `.quiet` | Secondary action |
| `.tile` | An answer: ready, right, wrong, resting |
| `.option` | A choice in setup, with a tick when chosen |
| `.felt`, `.tonal`, `.sheet` | Card, resting panel, Qur'an card |
| `.tabs` | Floating bar. The notch moves to the current tab |
| Lantern | Fills with light from the bottom |
| `Drawer` | Bottom sheet on phones, centred on desktop |
| `Skeleton` | Shape of the coming screen |
| `PullToRefresh` | A lantern that comes down and fills |
| `Guide` | think, explain, calm, surprised, happy, focus |

## 6. Motion

| Motion | Value |
|---|---|
| Lists arrive | 700 ms, `cubic-bezier(0.16, 1, 0.3, 1)`, 40 ms apart, together from the eighth |
| Press | Down in 90 ms to 0.96, leaning up to 9 degrees to where it was pressed, back on a 520 ms spring |
| Round opens | A circle from the button that was pressed, 620 ms. Browsers without view transitions just switch |
| Tab changes | The new tab comes in 32 px from the side it sits on |
| Right answer | Sparks of lantern light, 860 ms: 9, 14 from combo 5, 18 from combo 10 |
| Combo of 3, 5, 10, 15... | The screen's edge warms once, 1 s, behind everything |
| Stars on the result | Land one by one, 260 ms apart, with sparks and a vibration |
| Lanterns on the path | Come closer as they scroll into view |
| Home lantern and guide | Swing or hop when touched, just for fun |
| Lantern light | 700 ms |
| Sheet closes | 180 ms |

1. Every movement or vibration reports something that happened.
2. **A verse never moves.** It may only fade in. Sparks start below it or inside the answer
   panel, the warm edge sits behind it, and a word tile never leans. In Susun, loose words react to a tap.
3. With reduced motion set on the device, movement is off.
4. Vibration works in the Android app only and can be switched off.

## 7. Voice

Casual spoken Indonesian: kamu, udah, nggak, aja. A set of questions is a "sesi".

| Moment | Text |
|---|---|
| Start / continue | Main / Lanjut main |
| Right / missed | Betul! / Belum pas |
| Again / stop | Main lagi / Udahan dulu |
| Loading | Sebentar… |

- Short, plain sentences. No slogans, no guilt about missed days, no praise about faith.
- The Qur'an text and translation are never reworded. The privacy and source pages stay formal.

## 8. Rules for the Qur'an text

1. No seam, texture, character or confetti on the card.
2. Never strike through, cut short or change a verse. The word asked about gets a background colour only.
3. Wrong options in "Ayat berikutnya" are real, complete verses.
4. Not in an icon, and not used as decoration.
5. Susun shows loose words in the player's own order until it is checked. After a miss, the right verse is shown in full.
