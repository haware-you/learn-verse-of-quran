import { Check, Flame, Grid2x2, HelpCircle, Play } from "lucide-react";
import { surahName } from "../lib/content.ts";
import { currentSurah, currentStep, progress, type GameState, type Scope } from "../lib/game.ts";
import { localDay } from "../lib/storage.ts";
import { GuideSays, type Pose } from "./Guide.tsx";
import { Lantern } from "./Lantern.tsx";

const MIX: Scope = { mode: "mix", surah: null };

/** One thing to do. Everything else has its own tab. */
export function Home({ state, onStart }: { state: GameState; onStart: (scope: Scope) => void }) {
  const p = progress(state, localDay());
  const now = currentSurah(state);
  const lantern = p.surahs.find((s) => s.n === now)!;
  // An unfinished Arti round waits on its own tab.
  const open = state.open?.scope.mode === "meaning" ? null : state.open;
  const step = open && currentStep(open);
  const { scope } = open ?? { scope: MIX };

  const line = step
    ? `Tadi sampai soal ${step.position}${scope.surah ? ` di ${surahName.get(scope.surah)}` : ""}. Lanjut, yuk.`
    : p.due > 0
      ? `Ada ${p.due} soal yang waktunya diulang.`
      : p.today >= state.goal
        ? "Target hari ini udah beres. Mau nambah juga boleh."
        : state.rounds === 0
        ? "Sesi pertamamu udah siap."
        : "Nggak ada yang perlu diulang, coba soal baru yuk.";

  // Used here and in the onboarding only. A name after every answer would wear thin.
  const greeting = state.name ? `Hai, ${state.name}! ` : "";
  const pose: Pose = !step && p.today >= state.goal ? "calm" : !step && p.due > 0 ? "think" : "explain";

  return (
    <div className="stack home cascade" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <header className="row between">
        <p className="display" style={{ fontSize: "1rem" }}>
          Level {p.level.level}
        </p>
        <p className="row strong" style={{ gap: "1rem" }}>
          {state.combo >= 2 ? (
            <span className="row" style={{ gap: "0.25rem" }}>
              <Flame size={20} aria-hidden="true" />
              Kombo {state.combo}
            </span>
          ) : null}
          <span>{state.points} poin</span>
        </p>
      </header>

      <section className="hero center stack" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
        <div className="row middle">
          <Lantern fill={lantern.lit / lantern.total} strong={lantern.strong === lantern.total} size={104} sway />
        </div>
        <div>
          <p className="soft">Lagi dinyalain</p>
          <h1 className="sunny">{lantern.name}</h1>
          <p className="soft small">
            {lantern.lit} dari {lantern.total} soal udah nyala
          </p>
        </div>
      </section>

      <GuideSays pose={pose}>
        {greeting}
        {line}
      </GuideSays>

      <div className="stack center" style={{ "--gap": "1rem" } as React.CSSProperties}>
        <button type="button" className="btn huge" onClick={() => onStart(scope)}>
          <Play size={26} aria-hidden="true" />
          {step ? "Lanjut main" : "Main"}
        </button>
        <div className="grid two">
          <button type="button" className="quiet" onClick={() => onStart({ mode: "guess", surah: null })}>
            <HelpCircle size={20} aria-hidden="true" />
            Tebak aja
          </button>
          <button type="button" className="quiet" onClick={() => onStart({ mode: "puzzle", surah: null })}>
            <Grid2x2 size={20} aria-hidden="true" />
            Susun aja
          </button>
        </div>
      </div>

      <section className="felt stitched row between" aria-label="Target hari ini">
        <div>
          <h3>Target hari ini</h3>
          <p className="small muted">
            {p.today >= state.goal ? `Beres, udah ${p.today} sesi` : `${p.today} dari ${state.goal} sesi`}
          </p>
        </div>
        <div className="row" style={{ gap: "0.375rem" }} aria-hidden="true">
          {Array.from({ length: state.goal }, (_, i) => (
            <span
              key={i}
              className="tick"
              style={i < p.today ? { background: "var(--sun)", borderColor: "var(--sun-edge)" } : undefined}
            >
              {i < p.today ? <Check size={16} /> : null}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
