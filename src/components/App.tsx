import { App as Phone } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { startRound, type GameState, type Result, type Scope } from "../lib/game.ts";
import { setHaptics } from "../lib/feel.ts";
import { listenForPresses, openFromPress } from "../lib/motion.ts";
import { loadState, localDay, saveState } from "../lib/storage.ts";
import { BackupChoice } from "./Backup.tsx";
import { Home } from "./Home.tsx";
import { Onboarding, type Setup } from "./Onboarding.tsx";
import { PathScreen } from "./PathScreen.tsx";
import { ProgressScreen } from "./ProgressScreen.tsx";
import { PullToRefresh } from "./PullToRefresh.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import { RoundScreen } from "./RoundScreen.tsx";
import { SettingsScreen } from "./SettingsScreen.tsx";
import { Skeleton } from "./Skeleton.tsx";
import { TAB_ORDER, Tabs, type Tab } from "./Tabs.tsx";
import { WordsScreen } from "./WordsScreen.tsx";
import { useBackup } from "./useBackup.ts";
import { UpdateCard } from "./Update.tsx";
import { useUpdate } from "./useUpdate.ts";
import { useReminder } from "./useReminder.ts";

type View = { name: "tab"; tab: Tab } | { name: "round" } | { name: "result"; scope: Scope; result: Result };
const HOME: View = { name: "tab", tab: "home" };
/** Where a round came from: Arti has its own tab, every other round starts from Main or the path. */
const backFrom = (scope: Scope): View => (scope.mode === "meaning" ? { name: "tab", tab: "words" } : HOME);

/** A tab left open for days still runs the old app. Compares this page with the one online. */
async function isNewest(): Promise<boolean> {
  const mine = document.querySelector("astro-island")?.getAttribute("component-url");
  const page = await fetch("/index.html", { cache: "no-store", signal: AbortSignal.timeout(8000) });
  return !mine || !page.ok || (await page.text()).includes(mine);
}

export default function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [view, setView] = useState<View>(HOME);
  /** The surah whose sheet is open on the path. */
  const [sheet, setSheet] = useState<number | null>(null);
  /** The surah chosen for Arti. Undefined until chosen: then an unfinished round decides. */
  const [wordSurah, setWordSurah] = useState<number | null>();
  const [picking, setPicking] = useState(false);
  const [, redraw] = useState(0);
  const [scope, setScope] = useState<Scope>({ mode: "mix", surah: null });
  const [loadFailed, setLoadFailed] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  /** Which side a tab comes in from: 1 from the right, -1 from the left. */
  const [side, setSide] = useState(0);

  useEffect(listenForPresses, []);

  const load = useCallback(() => {
    loadState().then(setState, () => setLoadFailed(true));
  }, []);
  useEffect(load, [load]);

  useEffect(() => setHaptics(state?.haptics ?? true), [state?.haptics]);

  const save = useCallback((next: GameState) => {
    saveState(next).then(
      () => setUnsaved(false),
      () => setUnsaved(true),
    );
  }, []);
  const update = useCallback(
    (next: GameState) => {
      setState(next);
      save(next);
    },
    [save],
  );

  const backup = useBackup(state, update);
  const reminder = useReminder(state);
  const appUpdate = useUpdate();

  const go = useCallback((next: View) => {
    setSheet(null);
    setPicking(false);
    setView(next);
    window.scrollTo({ top: 0 });
  }, []);

  // Android's back button undoes one step at a time: sheet, screen, tab, app.
  const back = useRef<() => void>(() => {});
  back.current = () => {
    if (sheet !== null) setSheet(null);
    else if (picking) setPicking(false);
    else if (view.name === "tab" && view.tab === "home") void Phone.exitApp();
    else go(view.name === "tab" ? HOME : backFrom(scope));
  };
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = Phone.addListener("backButton", () => back.current());
    return () => void handle.then((h) => h.remove());
  }, []);

  if (loadFailed) {
    return (
      <div className="screen">
        <div className="felt stack" role="alert">
          <h2>Progresmu nggak bisa dibuka</h2>
          <p>Datanya nggak diubah sama sekali. Coba buka lagi.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setLoadFailed(false);
              load();
            }}
          >
            Coba lagi
          </button>
        </div>
      </div>
    );
  }
  if (!state) return <Skeleton />;

  const start = (next: Scope, from: GameState = state) => {
    const started = startRound(from, next, localDay(), Math.random);
    openFromPress(() => {
      if (started !== state) update(started);
      setScope(next);
      go({ name: "round" });
    });
  };

  if (!state.onboarded) {
    return (
      <Onboarding
        backup={backup}
        onDone={(setup: Setup, play) => {
          // Any round dealt before this knew nothing about what is memorised.
          const next = { ...state, ...setup, onboarded: true, open: null };
          if (play) start({ mode: "mix", surah: null }, next);
          else {
            update(next);
            go(HOME);
          }
        }}
      />
    );
  }

  const alert = unsaved ? (
    <div className="alert row between wrap" role="alert">
      <p>
        <strong>Belum tersimpan.</strong> Mungkin memori HP kamu penuh.
      </p>
      <button type="button" className="quiet" onClick={() => save(state)}>
        Coba lagi
      </button>
    </div>
  ) : null;

  /** Newer progress from another device, a newer app, and what is due if the day has changed. */
  const refresh = async () => {
    const synced = backup.status === "on" ? await backup.save(true) : true;
    if (!Capacitor.isNativePlatform() && !(await isNewest())) location.reload();
    redraw((n) => n + 1);
    return synced;
  };

  if (view.name === "round") {
    return (
      <>
        {alert}
        <RoundScreen
          state={state}
          onState={update}
          onExit={() => go(backFrom(scope))}
          onResult={(result) => go({ name: "result", scope, result })}
        />
      </>
    );
  }
  if (view.name === "result") {
    return (
      <>
        {alert}
        <ResultScreen result={view.result} state={state} onAgain={() => start(view.scope)} onHome={() => go(backFrom(view.scope))}
          scope={view.scope}
          onSave={
            backup.available && backup.status === "off"
              ? () => {
                  go({ name: "tab", tab: "settings" });
                  // Once Atur is on the page.
                  setTimeout(() => document.getElementById("backup-title")?.scrollIntoView({ block: "center" }), 60);
                }
              : null
          }
        />
      </>
    );
  }
  return (
    <>
      <PullToRefresh onRefresh={refresh} />
      <div className="screen with-tabs" style={{ "--side": side } as React.CSSProperties}>
        {alert}
        <BackupChoice backup={backup} state={state} />
        {view.tab === "home" ? <UpdateCard update={appUpdate} /> : null}
        {view.tab === "home" ? <Home state={state} onStart={start} /> : null}
        {view.tab === "path" ? (
          <PathScreen
            state={state}
            onStart={start}
            onKnown={(known) => update({ ...state, known })}
            sheet={sheet}
            onSheet={setSheet}
          />
        ) : null}
        {view.tab === "words" ? (
          <WordsScreen
            state={state}
            surah={wordSurah !== undefined ? wordSurah : state.open?.scope.mode === "meaning" ? state.open.scope.surah : null}
            onSurah={setWordSurah}
            picking={picking}
            onPicking={setPicking}
            onStart={start}
          />
        ) : null}
        {view.tab === "progress" ? <ProgressScreen state={state} /> : null}
        {view.tab === "settings" ? <SettingsScreen state={state} backup={backup} reminder={reminder} appUpdate={appUpdate} onChange={(patch) => update({ ...state, ...patch })} /> : null}
      </div>
      <Tabs
        tab={view.tab}
        onTab={(tab) => {
          setSide(Math.sign(TAB_ORDER.indexOf(tab) - TAB_ORDER.indexOf(view.tab)));
          go({ name: "tab", tab });
        }}
      />
    </>
  );
}
