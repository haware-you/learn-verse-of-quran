import { App as Phone } from "@capacitor/app";
import { useCallback, useEffect, useRef, useState } from "react";
import { accounts, ageStore, backup, canBackUp, needsOwnTap } from "../lib/account.ts";
import { checkAge, CLOSED_MS, isAdult, isClosed, type AgeMemory } from "../lib/age.ts";
import type { Outcome, Player } from "../lib/backup.ts";
import { CloudError } from "../lib/cloud.ts";
import type { GameState } from "../lib/game.ts";
import { setAside } from "../lib/storage.ts";

type Status = "loading" | "off" | "on" | "choose" | "newer";
type Problem = null | "offline" | "failed" | "other-account" | "half-deleted" | "blocked";
/** A burst of changes in Atur becomes one save. */
const WAIT_MS = 1500;

/** Connects the game to the optional backup. The game itself never waits for any of this. */
export function useBackup(state: GameState | null, onRestore: (state: GameState) => void) {
  const [status, setStatus] = useState<Status>(canBackUp ? "loading" : "off");
  const [player, setPlayer] = useState<Player | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  /** The technical reason, shown small so a screenshot is enough to find the cause. */
  const [detail, setDetail] = useState("");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [theirs, setTheirs] = useState<{ state: GameState; revision: string } | null>(null);

  const [age, setAge] = useState<AgeMemory>(null);

  const latest = useRef(state);
  latest.current = state;
  /** The account being saved to. Null stops any save still waiting its turn. */
  const active = useRef<Player | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  /** One request at a time, so a save can never overtake a delete or another save. True when it worked. */
  const run = useCallback((job: () => Promise<void>): Promise<boolean> => {
    const next = queue.current.then(async () => {
      setBusy(true);
      try {
        await job();
        return true;
      } catch (e) {
        const { code, message } = e as { code?: string; message?: string };
        setDetail((code || message || String(e)).slice(0, 90));
        setProblem(code === "auth/popup-blocked" ? "blocked" : e instanceof CloudError && e.problem !== "denied" ? "offline" : "failed");
        return false;
      } finally {
        setBusy(false);
      }
    });
    queue.current = next;
    return next;
  }, []);

  const off = useCallback(() => {
    active.current = null;
    setPlayer(null);
    setTheirs(null);
    setSavedAt(null);
    setStatus("off");
  }, []);

  const rememberAge = useCallback(async (m: AgeMemory) => {
    setAge(m);
    await ageStore.set(m);
  }, []);

  const apply = useCallback(
    (o: Outcome) => {
      setProblem(null);
      setTheirs(o.kind === "choose" ? { state: o.theirs, revision: o.revision } : null);
      if (o.kind === "saved" || o.kind === "restore") {
        setSavedAt(o.link.at);
        setStatus("on");
        if (o.kind === "restore") onRestore(o.state);
      } else setStatus(o.kind);
    },
    [onRestore],
  );

  const save = useCallback(
    (look = false) =>
      run(async () => {
        const mine = latest.current;
        if (active.current && mine) apply(await backup.sync(active.current.uid, mine, look ? () => latest.current === mine : undefined));
      }),
    [run, apply],
  );

  // Pick up where the last visit stopped.
  const loaded = state !== null;
  useEffect(() => {
    if (!canBackUp || !loaded) return;
    void (async () => {
      try {
        const known = await ageStore.get();
        setAge(known);
        const p = await accounts.current();
        if (!p) return off();
        // Nobody stays signed in without having answered the age question.
        if (!isAdult(known)) {
          off();
          await backup.forget();
          await accounts.signOut();
          return;
        }
        active.current = p;
        setPlayer(p);
        setStatus("on");
        void save(true);
      } catch {
        off();
      }
    })();
    // The save that failed for lack of a connection gets another try.
    const retry = () => void save(true);
    window.addEventListener("online", retry);
    const resumed = Phone.addListener("resume", retry);
    return () => {
      window.removeEventListener("online", retry);
      void resumed.then((h) => h.remove());
    };
  }, [loaded, off, save]);

  // Save after a finished round or a change in Atur, not after every answer.
  const marks = state ? JSON.stringify([state.rounds, state.onboarded, state.name, state.known, state.goal, state.haptics]) : "";
  useEffect(() => {
    if (!active.current || status !== "on") return;
    const t = setTimeout(() => void save(), WAIT_MS);
    return () => clearTimeout(t);
  }, [marks, status, save]);

  return {
    available: canBackUp,
    adult: isAdult(age),
    closed: isClosed(age, Date.now()),
    async answerAge(years: number) {
      const answer = checkAge(years);
      if (answer === "adult") await rememberAge({ answer });
      if (answer === "minor") await rememberAge({ answer, until: Date.now() + CLOSED_MS });
      return answer;
    },
    /** A parent signs in on a child's device, with the parent's own account. */
    parentHelps: () => rememberAge({ answer: "adult" }),
    needsOwnTap,
    /** Loads the sign-in code. Only call this for an adult. */
    prepare: () => run(() => accounts.prepare()),
    status,
    player,
    busy,
    problem,
    detail,
    savedAt,
    theirs: theirs?.state ?? null,
    save,
    connect: () =>
      run(async () => {
        setProblem(null);
        const p = await accounts.signIn();
        if (!p || !latest.current) return;
        active.current = p;
        setPlayer(p);
        setStatus("on");
        apply(await backup.sync(p.uid, latest.current));
      }),
    disconnect: () =>
      run(async () => {
        off();
        setProblem(null);
        await backup.forget();
        // Someone else may use this phone next.
        await rememberAge(null);
        await accounts.signOut();
      }),
    choose: (which: "phone" | "backup") =>
      run(async () => {
        const p = active.current;
        const mine = latest.current;
        if (!p || !mine || !theirs) return;
        try {
          if (which === "phone") apply({ kind: "saved", link: await backup.keepPhone(p.uid, mine, theirs.revision) });
          else {
            await setAside(mine);
            apply({ kind: "restore", state: theirs.state, link: await backup.keepBackup(p.uid, theirs.state, theirs.revision) });
          }
        } catch (e) {
          // The backup moved on while they were choosing. Show the new choice.
          if (!(e instanceof CloudError && e.problem === "changed")) throw e;
          apply(await backup.sync(p.uid, mine));
        }
      }),
    /** Removes the backup and the account. Progress on this phone stays. */
    erase: () =>
      run(async () => {
        const p = active.current;
        if (!p) return;
        setProblem(null);
        // Firebase deletes an account only right after a sign-in.
        const again = await accounts.signIn();
        if (!again) return;
        if (again.uid !== p.uid) {
          off();
          await backup.forget();
          await accounts.signOut();
          setProblem("other-account");
          return;
        }
        await backup.erase(p.uid);
        off();
        try {
          await accounts.remove();
          await rememberAge(null);
        } catch {
          setProblem("half-deleted");
        }
        await accounts.signOut().catch(() => {});
      }),
  };
}
export type BackupControls = ReturnType<typeof useBackup>;
