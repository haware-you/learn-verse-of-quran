# MurajaahKu: UX flow

Describes version 0.22.0. Screen texts are quoted in Indonesian, as the app shows them.

## 1. Getting in

```mermaid
flowchart TD
  W[murajaahku.vercel.app] --> K{Set up on this device?}
  K -->|No| L[Launch page for parents]
  K -->|Yes| M[Main]
  L -->|Main di browser| S{Set up?}
  A[Android app] --> S
  S -->|No| O[Onboarding]
  S -->|Yes| M
  O -->|Mulai sesi pertama| R[Session]
  O -->|Lewati| M
```

## 2. Onboarding, 4 steps

| Step | Asks | Notes |
|---|---|---|
| 1 | "Aku panggil kamu siapa?" | May stay empty. Also offers "Masuk dengan Google" to fetch earlier progress |
| 2 | "Mau murajaah yang mana?" | Nothing yet, 10 surahs, half a juz, Juz 30, Juz 29, 1.5, 2, 3 or 5 juz, or pick by juz or surah |
| 3 | "Mau main berapa sesi sehari?" | Santai 1, Rutin 3, Semangat 5 |
| 4 | "Coba satu soal dulu" | One practice question, not scored |

"Lewati" is available on every step. All answers can be changed later in Atur.

## 3. The five tabs

```mermaid
flowchart LR
  M[Main] --> R[Session]
  J[Jalur] --> SH[Surah sheet] --> R
  AR[Arti] --> P[Surah picker] --> AR
  AR --> R2[Word session]
  R --> H[Result]
  R2 --> H
  PR[Progres]
  AT[Atur] --> B[Backup]
```

| Tab | Shows | Main action |
|---|---|---|
| **Main** | Current lantern, the guide, today's goal | **Main**: both verse games mixed. Smaller: "Tebak aja", "Susun aja" |
| **Jalur** | 48 lanterns from An-Nas backwards | Tap a lantern or its name to open that surah. None is locked |
| **Arti** | Chosen surah, words known, "Kamus kecilmu" | **Main**: a session from that surah or all of them |
| **Progres** | Level, "Sering ketuker nih", 7 badges | None, it is for reading |
| **Atur** | Name, goal, what to revise, vibration, backup, source and privacy pages | Changes save at once |

## 4. A session

```mermaid
flowchart TD
  Q[Question] -->|answer| F[Feedback with the right answer]
  F -->|Lanjut, more left| Q
  F -->|first round done| X{Any missed?}
  X -->|Yes| T[Each missed one once more] --> E[Result]
  X -->|No| E
  E -->|Main lagi| Q
  E -->|Udahan dulu| Home[Tab it came from]
```

| State | What happens |
|---|---|
| Right | "Betul!", points, combo from 2 in a row, happy guide |
| Missed | "Belum pas", the right answer, surprised guide, no points lost |
| Second try | "Yang ini tadi belum pas. Coba lagi, yuk." No hints |
| Susun | Tap words into the line, tap again to take one back, then check |
| Leaving | The cross keeps the session. The button then says "Lanjut main" |
| Result | Stars, points, lanterns that gained light, and the missed questions with their answers |

## 5. Backup

```mermaid
flowchart TD
  G[Masuk dengan Google] --> A{Berapa umurmu?}
  A -->|Under 18| N[Closed for 24 hours. The game still works]
  N -->|Ayah atau Bunda mau bantu| M{A sum}
  M -->|Right| P
  A -->|18 or older| P[Google account picker]
  P --> C{Backup found?}
  C -->|None| U[This device is saved]
  C -->|Found, nothing played here| D[Backup is loaded]
  C -->|Found, both have progress| Z[Progresmu ada dua: player chooses]
```

- The sum keeps small children from wandering through. It does not prove who is answering.
- On the web, the Google button needs a second tap after the age question, or the browser may
  block Google's window.
- Inside apps such as Instagram, Google sign-in is blocked by Google. The app says to open Chrome or Safari.
- **Keluar** signs out and keeps progress on the device. Deleting removes the backup and the
  account, and keeps progress on the device too.

### Reminder, Android only

**Pengingat murajaah** in Atur: explanation, Android's own question, then the time. Refused: Atur
says so and opens the phone's settings. The website shows nothing about reminders.

### New version, Android app from the website only

The app asks GitHub for the newest release when it opens, and again after 12 hours. If there is one,
Main and Atur show **Ada versi baru** with **Perbarui**: download with a progress bar, then
Android's own install question. The first time, Android wants a permission; the card opens that
setting. Never shown during a session. Atur always shows the version, and **Cek versi baru**.

## 6. Pull to refresh

On any tab, by touch. A lantern comes down and fills. The page itself stays put. It:

1. Fetches newer progress from another device, when signed in.
2. Reloads the website if a newer version is online.
3. Redraws, so a new day's reviews appear.

## 7. Edge cases

| Case | What happens |
|---|---|
| Slow opening | A skeleton in the shape of Main, or of onboarding for a new visitor |
| Device storage is full | "Belum tersimpan" stays on screen with "Coba lagi" |
| Saved progress can't be read | A copy is kept aside, then the app starts clean |
| No internet | The game goes on. The backup retries when the connection returns |
| Backup made by a newer app | Never overwritten. The app asks to be updated |
| Another surah is chosen in Arti mid-session | Warns that the open session will close and points stay |
| Android back button | Closes the sheet, then the screen, then the tab, then the app |

## 8. Rules for focus

1. One question per screen.
2. One yellow button per screen.
3. Progress is always visible as segments at the top.
4. No countdown.
5. A session has a clear end and never starts another by itself.
