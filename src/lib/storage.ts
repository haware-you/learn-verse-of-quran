import { Preferences } from "@capacitor/preferences";
import { questionById, verses } from "./content.ts";
import { emptyState, type GameState } from "./game.ts";

/**
 * Progress lives on the device only, as one JSON value: SharedPreferences on Android,
 * UserDefaults on iOS, localStorage in a browser. Not plain localStorage everywhere,
 * because a phone may clear a web view's storage when it runs low on space.
 */
const KEY = "main-ayat/state";

/** Rejects anything this version cannot play, instead of crashing on it later. */
export function parseState(raw: string): GameState | null {
  try {
    const s = JSON.parse(raw) as GameState;
    if (s?.v !== 1 || typeof s.points !== "number" || !s.memory || !s.days || !s.open) return null;
    // A content update may drop a question. Forget only the round or memory that used it.
    const open = Object.fromEntries(
      Object.entries(s.open).filter(([, r]) =>
        r!.items.every((it) => {
          const q = questionById.get(it.id);
          if (!q) return false;
          if (q.type === "order") return [...it.options].sort().join(" ") === [...verses.get(q.key)!.words].sort().join(" ");
          return true;
        }),
      ),
    );
    const memory = Object.fromEntries(Object.entries(s.memory).filter(([id]) => questionById.has(id)));
    return { ...emptyState(), ...s, open, memory };
  } catch {
    return null;
  }
}

export async function loadState(): Promise<GameState> {
  const { value } = await Preferences.get({ key: KEY });
  if (!value) return emptyState();
  const state = parseState(value);
  if (state) return state;
  // Unreadable. Keep the original so it can be recovered, then start clean.
  await Preferences.set({ key: `${KEY}.unreadable`, value });
  return emptyState();
}

/** Writes run one after another, so an older state can never land on top of a newer one. */
let queue: Promise<unknown> = Promise.resolve();
export function saveState(state: GameState): Promise<void> {
  const write = queue.then(() => Preferences.set({ key: KEY, value: JSON.stringify(state) }));
  queue = write.catch(() => {});
  return write;
}

/** The phone's own date, so a day ends at the player's midnight. */
export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
