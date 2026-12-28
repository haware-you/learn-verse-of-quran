import type { GameState } from "./game.ts";
import { CloudError, type Cloud } from "./cloud.ts";
import { parseState } from "./storage.ts";

/**
 * Optional backup of the whole game state to the player's own account. The phone stays the
 * source of truth: the game never waits for this, and never needs it.
 *
 * The one rule: two different histories are never merged or silently replaced. When the
 * backup holds something this phone has not seen, the player chooses.
 */
export type Player = { uid: string; email: string };
export interface Accounts {
  /** Gets the account picker ready, so it can open straight after a tap. */
  prepare(): Promise<void>;
  current(): Promise<Player | null>;
  /** Null when the player closed the account picker. */
  signIn(): Promise<Player | null>;
  signOut(): Promise<void>;
  /** Needs a recent sign-in. */
  remove(): Promise<void>;
}
/** What this phone last saw in the backup. */
export type Link = { uid: string; revision: string; saved: string; at: number };
export interface LinkStore {
  get(): Promise<Link | null>;
  set(link: Link | null): Promise<void>;
}
export type Outcome =
  | { kind: "saved"; link: Link }
  /** The backup should replace what is on this phone. */
  | { kind: "restore"; state: GameState; link: Link }
  | { kind: "choose"; theirs: GameState; revision: string }
  /** Written by a newer version of the app. Never overwritten. */
  | { kind: "newer" };

/** Short fingerprint, to tell whether anything changed since the last save. */
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `${text.length}-${h.toString(36)}`;
}
const isFresh = (s: GameState) => s.rounds === 0 && s.points === 0 && Object.keys(s.memory).length === 0;

export function backups(cloud: Cloud, links: LinkStore, now = () => Date.now()) {
  async function remember(uid: string, revision: string, saved: string): Promise<Link> {
    const link = { uid, revision, saved: fingerprint(saved), at: now() };
    await links.set(link);
    return link;
  }

  async function compare(uid: string, state: GameState): Promise<Outcome> {
    const text = JSON.stringify(state);
    const found = await cloud.read(uid);
    if (!found) return { kind: "saved", link: await remember(uid, await cloud.write(uid, text, null), text) };
    if (found.state === text) return { kind: "saved", link: await remember(uid, found.revision, text) };
    const theirs = parseState(found.state);
    if (!theirs) return { kind: "newer" };
    if (isFresh(state)) return { kind: "restore", state: theirs, link: await remember(uid, found.revision, JSON.stringify(theirs)) };
    return { kind: "choose", theirs, revision: found.revision };
  }

  /**
   * Another device may have played on since this one was last open. With nothing unsaved here,
   * its progress is simply newer, so it is taken over without asking.
   * `untouched` is asked last: an answer given while waiting must not be lost.
   */
  async function pull(uid: string, link: Link, untouched: () => boolean): Promise<Outcome> {
    const found = await cloud.read(uid);
    if (!found || found.revision === link.revision) return { kind: "saved", link };
    const theirs = parseState(found.state);
    if (!theirs) return { kind: "newer" };
    if (!untouched()) return { kind: "saved", link };
    return { kind: "restore", state: theirs, link: await remember(uid, found.revision, JSON.stringify(theirs)) };
  }

  /** Saves this phone's progress, or says why that needs the player first. `untouched` also looks for newer progress. */
  async function sync(uid: string, state: GameState, untouched?: () => boolean): Promise<Outcome> {
    const link = await links.get();
    if (!link || link.uid !== uid) return compare(uid, state);
    const text = JSON.stringify(state);
    if (link.saved === fingerprint(text)) return untouched ? pull(uid, link, untouched) : { kind: "saved", link };
    try {
      return { kind: "saved", link: await remember(uid, await cloud.write(uid, text, link.revision), text) };
    } catch (e) {
      // Also covers a save that arrived but whose answer was lost: then the texts are equal.
      if (e instanceof CloudError && e.problem === "changed") return compare(uid, state);
      throw e;
    }
  }

  return {
    sync,
    /** The player chose this phone. Fails if the backup changed again while they were choosing. */
    async keepPhone(uid: string, state: GameState, revision: string): Promise<Link> {
      const text = JSON.stringify(state);
      return remember(uid, await cloud.write(uid, text, revision), text);
    },
    keepBackup: (uid: string, theirs: GameState, revision: string) => remember(uid, revision, JSON.stringify(theirs)),
    async erase(uid: string): Promise<void> {
      await cloud.remove(uid);
      await links.set(null);
    },
    forget: () => links.set(null),
  };
}
export type Backups = ReturnType<typeof backups>;
