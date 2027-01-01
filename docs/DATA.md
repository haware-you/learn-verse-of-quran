# MurajaahKu: data

Describes version 0.22.0. **There is no SQL database.** The first plan had three Postgres
tables. The app now works on the device, so one saved value replaces them.

## 1. Where everything lives

```mermaid
flowchart LR
  Q[data/quran, data/arti.txt] -->|npm run content| C[src/data/content.json]
  C --> G[Game engine]
  G <--> S[(Saved state on the device)]
  S <-->|optional, adults| F[(Firestore: one document per player)]
```

| Data | Where | Changes when |
|---|---|---|
| Verses, questions, word meanings | `src/data/content.json`, ships with the app | A new version is built |
| Progress and settings | On the device | After every answer |
| Reminder time | On the device only, `main-ayat/reminder`. Never in the backup | It is changed in Atur |
| Backup | Firestore, project `murajaahku-14dad`, Jakarta | After a finished session or a change in Atur |

## 2. Content

Built by `scripts/build-content.ts`. Never edit `content.json` by hand.

| Part | Count | Shape |
|---|---|---|
| `surahs` | 69 | number, name, Arabic name |
| `verses` | 1,726 | surah, ayah, Arabic, Kemenag translation |
| `questions` | 4,086 | an ID, see below |
| `words` | 553 | verse, word position, kind, meaning, group |

The source writes open tanween with three code points made for the King Fahd Complex's older
fonts. The build turns them into the standard ones (U+08F0 to U+08F2), because Amiri draws the old
ones as other marks. Nothing else in the Arabic changes.

All 114 surahs stay in `data/quran/`, because duplicates are checked against the whole Qur'an.

**Question IDs** are also the keys of a player's memory, so they must stay the same between versions:

| Type | ID | Example |
|---|---|---|
| Which surah | `surah\|surah:ayah` | `surah\|112:1` |
| Next verse | `next\|surah:ayah` | `next\|112:1` |
| Word order | `order\|surah:ayah` | `order\|112:3` |
| Word meaning | `mean\|surah:ayah\|word` | `mean\|114:1\|1` |

Words count from 0. In `arti.txt`, moving a line to another word position resets what players
learned about it.

**One line of `data/arti.txt`:** `114:1:1|v|aku berlindung|lindung`

Position, kind (noun, verb, description, people, attribute of Allah), meaning, and a group of words
too close in meaning to compete. The build stops if the meaning isn't in the translation of that verse.

## 3. Saved state on the device

One JSON value under the key `main-ayat/state`. Android keeps it in SharedPreferences, the browser
in localStorage as `CapacitorStorage.main-ayat/state`. The key has the app's first name on purpose:
renaming it would lose everyone's progress.

| Field | Meaning |
|---|---|
| `v` | Format version, now 2. Version 1 is converted on opening |
| `onboarded`, `name`, `known`, `goal`, `haptics` | Setup answers |
| `points`, `combo`, `bestCombo`, `correct`, `rounds`, `perfect` | Totals |
| `days` | Finished sessions per local date |
| `memory` | One entry per question met, by question ID |
| `open` | The unfinished session, or null |

One entry in `memory`:

```json
{ "box": 2, "dueOn": "2026-12-31", "seen": 3, "wrong": 1, "mixed": { "113": 1 } }
```

`mixed` counts what the question was mistaken for. "Sering ketuker nih" reads it. Level, badges,
lanterns and due reviews are worked out from this data and never stored.

**Other keys**

| Key | Holds |
|---|---|
| `main-ayat/state.unreadable` | A state that could not be read, kept for rescue |
| `main-ayat/state.replaced` | The progress a chosen backup replaced |
| `main-ayat/age` | "Adult", or "not yet" with an end time. Never the age itself |
| `main-ayat/backup` | Which backup this device last saw |

## 4. The backup

One document per player: `backups/{uid}`, with one field `state`, the same JSON as on the device.
Firebase Authentication also keeps the Google account's name, email address and user ID.

**Rules** ([firestore.rules](../firestore.rules)): only the signed-in owner can read, write or delete
the document. It may hold only `state`, as text under 900,000 characters. The rules can't check age,
the app does that. After changing the file, paste it in the Firebase console, because it isn't published automatically.

**How two devices stay in step**

1. Every save names the version it replaces. The server refuses it if another device saved first.
2. Nothing unsaved here and a newer backup there: the newer one is loaded without asking.
3. Both have progress the other hasn't seen: the player chooses. The two are never merged.
4. A backup in a format this version can't read is never overwritten.

## 5. Changing the format safely

1. Adding a field: give it a default in `emptyState()`. Older data then opens as before.
2. Changing what a field means: raise `v` and convert the old version in `src/lib/storage.ts`.
3. Add a test that opens the old format.
4. Removing a question is safe. Its memory is dropped on opening, and only a session using it is lost.

## 6. Limits

- Clearing the browser's data or uninstalling the app deletes progress that has no backup.
- One player per device.
- A question answered on two devices without internet in between can't be combined.
