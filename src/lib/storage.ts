import { Preferences } from "@capacitor/preferences";
import { standardTanween } from "./arabic.ts";
import { questionById, verses } from "./content.ts";
import { correctOption, emptyState, type GameState, type Round } from "./game.ts";

/**
 * Progress lives on the device only, as one JSON value: SharedPreferences on Android,
 * UserDefaults on iOS, localStorage in a browser. Not plain localStorage everywhere,
 * because a phone may clear a web view's storage when it runs low on space.
 */
// The app's first name. Kept on purpose: renaming it would lose the progress already saved.
const KEY = "main-ayat/state";

/** Version 1 kept one open round per game and had no onboarding. */
function fromV1(s: any): any {
  const old = s.open?.guess ?? s.open?.puzzle;
  return {
    ...s,
    v: 2,
    onboarded: false,
    open: old
      ? {
          scope: { mode: old.mode, surah: null },
          items: old.items,
          answers: old.answers.map((a: object) => ({ ...a, lit: false })),
          hints: old.hints,
        }
      : null,
  };
}

/** A content update may drop or reword a question. Then only the round that used it goes. */
function playable(round: Round): boolean {
  return round.items.every((it) => {
    const q = questionById.get(it.id);
    if (!q) return false;
    if (q.type !== "order") return it.options.includes(correctOption(q));
    return [...it.options].sort().join(" ") === [...verses.get(q.key)!.words].sort().join(" ");
  });
}

/** Puzzle words saved before 0.21.1 still hold the old tanween code points. */
function withStandardTanween(round: Round): Round {
  return { ...round, items: round.items.map((it) => ({ ...it, options: it.options.map(standardTanween) })) };
}

export const MAX_NAME = 20;
/** One line, no stray spaces, short enough for the guide's bubble. */
export function cleanName(name: unknown): string {
  return typeof name === "string" ? [...name.replace(/\s+/g, " ").trim()].slice(0, MAX_NAME).join("").trim() : "";
}

/** Rejects anything this version cannot play, instead of crashing on it later. */
export function parseState(raw: string): GameState | null {
  try {
    let s = JSON.parse(raw);
    if (s?.v === 1) s = fromV1(s);
    if (s?.v !== 2 || typeof s.points !== "number" || !s.memory || !s.days) return null;
    const open = s.open && withStandardTanween(s.open);
    const memory = Object.fromEntries(Object.entries(s.memory).filter(([id]) => questionById.has(id)));
    return { ...emptyState(), ...s, name: cleanName(s.name), memory, open: open && playable(open) ? open : null } as GameState;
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

/** Keeps the progress a restored backup replaces, in case the player chose the wrong one. */
export const setAside = (state: GameState) => Preferences.set({ key: `${KEY}.replaced`, value: JSON.stringify(state) });

/** The phone's own date, so a day ends at the player's midnight. */
export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
