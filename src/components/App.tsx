import { App as Phone } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Mode } from "../lib/content.ts";
import { startRound, type GameState, type Result } from "../lib/game.ts";
import { loadState, localDay, saveState } from "../lib/storage.ts";
import { Home } from "./Home.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import { RoundScreen } from "./RoundScreen.tsx";

type View = { name: "home" } | { name: "round"; mode: Mode } | { name: "result"; mode: Mode; result: Result };

export default function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [view, setView] = useState<View>({ name: "home" });
  const [loadFailed, setLoadFailed] = useState(false);
  const [unsaved, setUnsaved] = useState(false);

  const load = useCallback(() => {
    loadState().then(setState, () => setLoadFailed(true));
  }, []);
  useEffect(load, [load]);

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

  const go = useCallback((next: View) => {
    setView(next);
    window.scrollTo({ top: 0 });
  }, []);

  // Android's back button: leave the round first, and only then the app.
  const viewName = useRef(view.name);
  viewName.current = view.name;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = Phone.addListener("backButton", () => {
      if (viewName.current === "home") void Phone.exitApp();
      else go({ name: "home" });
    });
    return () => void handle.then((h) => h.remove());
  }, [go]);

  if (loadFailed) {
    return (
      <div className="panel stack" role="alert">
        <p className="strong">Kemajuanmu tidak bisa dibaca.</p>
        <p>Data belum diubah. Coba buka lagi.</p>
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
    );
  }
  if (!state) return <p className="muted">Memuat…</p>;

  const start = (mode: Mode) => {
    const next = startRound(state, mode, localDay(), Math.random);
    if (next !== state) update(next);
    go({ name: "round", mode });
  };

  return (
    <>
      {unsaved ? (
        <div className="verdict row between wrap" data-ok="false" role="alert" style={{ marginBottom: "1rem" }}>
          <p>
            <strong>Belum tersimpan.</strong> Ruang ponsel mungkin penuh.
          </p>
          <button type="button" className="quiet" onClick={() => save(state)}>
            Coba lagi
          </button>
        </div>
      ) : null}
      {view.name === "home" ? <Home state={state} onStart={start} /> : null}
      {view.name === "round" ? (
        <RoundScreen
          mode={view.mode}
          state={state}
          onState={update}
          onExit={() => go({ name: "home" })}
          onResult={(result) => go({ name: "result", mode: view.mode, result })}
        />
      ) : null}
      {view.name === "result" ? (
        <ResultScreen
          result={view.result}
          points={state.points}
          onAgain={() => start(view.mode)}
          onHome={() => go({ name: "home" })}
        />
      ) : null}
    </>
  );
}
