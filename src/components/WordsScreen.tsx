import { Check, ChevronDown, Play } from "lucide-react";
import { useEffect, useRef } from "react";
import { PATH, reference, surahName, vocabulary, wordOf } from "../lib/content.ts";
import { feel } from "../lib/feel.ts";
import { currentStep, sameScope, wordProgress, type GameState, type Scope } from "../lib/game.ts";
import { localDay } from "../lib/storage.ts";
import { Drawer } from "./Drawer.tsx";

/** Surahs that have words, in the order of the path. */
const WITH_WORDS = PATH.filter((n) => vocabulary.some((q) => q.surah === n));

/** The Arti game has its own tab: its words are counted here and nowhere else. */
export function WordsScreen({
  state,
  surah,
  onSurah,
  picking,
  onPicking,
  onStart,
}: {
  state: GameState;
  /** Null means every surah. */
  surah: number | null;
  onSurah: (n: number | null) => void;
  picking: boolean;
  onPicking: (on: boolean) => void;
  onStart: (scope: Scope) => void;
}) {
  const scope: Scope = { mode: "meaning", surah };
  const w = wordProgress(state, localDay(), surah);
  const step = state.open && sameScope(state.open.scope, scope) ? currentStep(state.open) : null;
  const replaces = !step && !!state.open?.answers.length;
  const size = Math.min(5, w.total);
  const all = wordProgress(state, localDay());
  return (
    <div className="stack gap-l cascade">
      <header>
        <h1>Arti kata</h1>
        <p className="soft">Pilih surahnya, terus tebak arti katanya.</p>
      </header>

      <div className="stack" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
        <button type="button" className="option picker" aria-haspopup="dialog" onClick={() => onPicking(true)}>
          <span className="grow">
            <span className="small muted" style={{ display: "block" }}>
              Surah
            </span>
            <span className="display">{surah === null ? "Semua surah" : surahName.get(surah)}</span>
          </span>
          <ChevronDown size={24} aria-hidden="true" />
        </button>
        <button type="button" className="btn huge" onClick={() => onStart(scope)}>
          <Play size={26} aria-hidden="true" />
          {step ? "Lanjut main" : `Main ${size} kata`}
        </button>
        {step ? <p className="small soft center">Tadi sampai soal {step.position}. Lanjut, yuk.</p> : null}
        {replaces ? <p className="small soft center">Sesi yang belum kelar bakal ditutup. Poinnya tetap ada.</p> : null}
      </div>

      <WordBar known={w.known} total={w.total} surah={surah}>
        {w.due > 0 ? `Ada ${w.due} kata yang waktunya diulang.` : null}
      </WordBar>

      {all.met.length ? (
        <details className="dictionary">
          <summary>
            <span>
              <span className="display small">Kamus kecilmu</span>
              <span className="small muted" style={{ display: "block" }}>
                {all.met.length} kata yang udah ketemu
              </span>
            </span>
            <ChevronDown size={22} aria-hidden="true" />
          </summary>
          <ul className="stack pair cascade" style={{ "--gap": "0.625rem", marginTop: "1rem" } as React.CSSProperties}>
            {all.met.map(({ question, known }) => (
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

      {picking ? <SurahPicker state={state} surah={surah} onSurah={onSurah} onClose={() => onPicking(false)} /> : null}
    </div>
  );
}

function SurahPicker({
  state,
  surah,
  onSurah,
  onClose,
}: {
  state: GameState;
  surah: number | null;
  onSurah: (n: number | null) => void;
  onClose: () => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // Opens at the surah that is chosen now, which can be far down the list.
    const chosen = list.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    chosen?.focus({ preventScroll: true });
    if (list.current && chosen) list.current.scrollTop = chosen.offsetTop - list.current.offsetTop - 80;
  }, []);
  return (
    <Drawer label="picker-title" className="picker-sheet" onClose={onClose}>
      {(close) => (
        <>
          <div className="row between">
            <h2 id="picker-title">Mau surah yang mana?</h2>
            <button type="button" className="quiet" onClick={close}>
              Tutup
            </button>
          </div>
          <ul ref={list} className="cascade">
            {[null, ...WITH_WORDS].map((n) => {
              const w = wordProgress(state, "", n);
              const on = n === surah;
              return (
                <li key={n ?? "all"}>
                  <button
                    type="button"
                    className="option"
                    aria-pressed={on}
                    onClick={() => {
                      feel.tap();
                      onSurah(n);
                      close();
                    }}
                  >
                    <span className="tick">{on ? <Check size={16} /> : null}</span>
                    <span className="grow">{n === null ? "Semua surah" : surahName.get(n)}</span>
                    <span className="small muted nowrap">
                      <span className="sr-only">udah kenal </span>
                      {w.known} dari {w.total} kata
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Drawer>
  );
}

export function WordBar({ known, total, surah = null, children }: { known: number; total: number; surah?: number | null; children?: React.ReactNode }) {
  return (
    <section className="felt stitched stack" aria-label="Kata yang udah kamu kenal" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
      <h2>
        {known} dari {total} kata {surah === null ? "" : `${surahName.get(surah)} `}udah kamu kenal
      </h2>
      <div className="bar" aria-hidden="true">
        <span style={{ width: `${(100 * known) / total}%` }} />
      </div>
      {children ? <p className="small">{children}</p> : null}
    </section>
  );
}
