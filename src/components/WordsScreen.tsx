import { Check, ChevronDown, Play } from "lucide-react";
import { reference, wordOf } from "../lib/content.ts";
import { currentStep, wordProgress, type GameState, type Scope } from "../lib/game.ts";
import { localDay } from "../lib/storage.ts";

export const WORDS: Scope = { mode: "meaning", surah: null };

/** The Arti game has its own tab: its words are counted here and nowhere else. */
export function WordsScreen({ state, onStart }: { state: GameState; onStart: (scope: Scope) => void }) {
  const w = wordProgress(state, localDay());
  const step = state.open?.scope.mode === "meaning" ? currentStep(state.open) : null;
  return (
    <div className="stack gap-l">
      <header>
        <h1>Arti kata</h1>
        <p className="soft">Kenali kata-kata penting dari An-Nas sampai Ad-Duhaa.</p>
      </header>

      <WordBar known={w.known} total={w.total}>
        {step
          ? `Tadi sampai soal ${step.position}. Lanjut, yuk.`
          : w.due > 0
            ? `Ada ${w.due} kata yang waktunya diulang.`
            : "Satu ronde isinya 5 kata."}
      </WordBar>

      <button type="button" className="btn huge" onClick={() => onStart(WORDS)}>
        <Play size={26} aria-hidden="true" />
        {step ? "Lanjut main" : "Main"}
      </button>

      {w.met.length ? (
        <details className="dictionary">
          <summary>
            <span>
              <span className="display small">Kamus kecilmu</span>
              <span className="small muted" style={{ display: "block" }}>
                {w.met.length} kata yang udah ketemu
              </span>
            </span>
            <ChevronDown size={22} aria-hidden="true" />
          </summary>
          <ul className="stack pair" style={{ "--gap": "0.625rem", marginTop: "1rem" } as React.CSSProperties}>
            {w.met.map(({ question, known }) => (
              <li key={question.id} className="sheet row between">
                <div>
                  <p className="strong">{question.word!.meaning}</p>
                  <p className="small muted row" style={{ gap: "0.25rem" }}>
                    {reference(question.key)}
                    {known ? <Check size={16} role="img" aria-label="udah kamu kenal" /> : null}
                  </p>
                </div>
                <p className="arabic-sm nowrap" lang="ar">
                  {wordOf(question)}
                </p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

export function WordBar({ known, total, children }: { known: number; total: number; children?: React.ReactNode }) {
  return (
    <section className="felt sun stitched stack" aria-label="Kata yang udah kamu kenal" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
      <h2>
        {known} dari {total} kata udah kamu kenal
      </h2>
      <div className="bar" aria-hidden="true">
        <span style={{ width: `${(100 * known) / total}%` }} />
      </div>
      {children ? <p className="small">{children}</p> : null}
    </section>
  );
}
