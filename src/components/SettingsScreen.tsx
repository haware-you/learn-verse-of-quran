import type { GameState } from "../lib/game.ts";
import { GoalPicker, KnownPicker } from "./Setup.tsx";

export function SettingsScreen({
  state,
  onChange,
}: {
  state: GameState;
  onChange: (patch: Partial<Pick<GameState, "known" | "goal" | "haptics">>) => void;
}) {
  return (
    <div className="stack gap-l">
      <div>
        <h1>Atur</h1>
        <p className="soft">Begitu diganti, langsung kesimpan.</p>
      </div>
      <section className="stack" aria-labelledby="goal-title">
        <h2 id="goal-title">Target harian</h2>
        <GoalPicker goal={state.goal} onGoal={(goal) => onChange({ goal })} />
      </section>
      <section className="stack" aria-labelledby="known-title">
        <div>
          <h2 id="known-title">Surah yang udah hafal</h2>
          <p className="soft small">Kepakai mulai ronde berikutnya.</p>
        </div>
        <KnownPicker known={state.known} onKnown={(known) => onChange({ known })} />
      </section>
      <section>
        <button
          type="button"
          role="switch"
          className="tonal row between full switch"
          aria-checked={state.haptics}
          onClick={() => onChange({ haptics: !state.haptics })}
        >
          <span>
            <span className="strong">Getar</span>
            <span className="small soft" style={{ display: "block" }}>
              HP bergetar dikit pas kamu jawab.
            </span>
          </span>
          <span className="knob" aria-hidden="true" />
        </button>
      </section>
      <footer className="grid two">
        <a className="quiet" href="/sumber.html">
          Sumber teks
        </a>
        <a className="quiet" href="/privasi.html">
          Privasi
        </a>
      </footer>
    </div>
  );
}
