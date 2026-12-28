import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PATH, questions, surahName } from "../lib/content.ts";
import { currentSurah, progress, type GameState, type Scope } from "../lib/game.ts";
import { feel } from "../lib/feel.ts";
import { localDay } from "../lib/storage.ts";
import { Lantern } from "./Lantern.tsx";

/** Short groups, so the path never shows 48 things at once. */
const PARTS = [
  [114, 105],
  [104, 97],
  [96, 87],
  [86, 78],
  [77, 72],
  [71, 67],
].map(([from, to]) => PATH.filter((n) => n <= from && n >= to));

const STEP = 116;
/** Horizontal position of each stop, in percent. */
const SWING = [30, 46, 66, 74, 60, 40, 26, 34, 54, 70];
const x = (i: number) => SWING[i % SWING.length];

type Row = ReturnType<typeof progress>["surahs"][number];

export function PathScreen({
  state,
  onStart,
  onKnown,
  sheet,
  onSheet,
}: {
  state: GameState;
  onStart: (scope: Scope) => void;
  onKnown: (known: number[]) => void;
  sheet: number | null;
  onSheet: (n: number | null) => void;
}) {
  const rows = new Map(progress(state, localDay()).surahs.map((s) => [s.n, s]));
  const now = currentSurah(state);
  const picked = sheet === null ? null : rows.get(sheet)!;

  return (
    <div className="stack">
      <header>
        <h1>Jalur Juz 29 dan 30</h1>
        <p className="soft">Ketuk lentera buat pilih surah.</p>
      </header>
      {PARTS.map((part) => (
        <Part key={part[0]} part={part} rows={rows} now={now} known={state.known} onPick={onSheet} />
      ))}
      {picked ? (
        <SurahSheet
          row={picked}
          known={state.known.includes(picked.n)}
          replaces={state.open !== null && state.open.scope.surah !== picked.n && state.open.answers.length > 0}
          onKnown={(on) => onKnown(on ? [...state.known, picked.n] : state.known.filter((n) => n !== picked.n))}
          onPlay={() => onStart({ mode: "mix", surah: picked.n })}
          onClose={() => onSheet(null)}
        />
      ) : null}
    </div>
  );
}

function Part({
  part,
  rows,
  now,
  known,
  onPick,
}: {
  part: number[];
  rows: Map<number, Row>;
  now: number;
  known: number[];
  onPick: (n: number) => void;
}) {
  const [open, setOpen] = useState(part.includes(now));
  const full = part.filter((n) => rows.get(n)!.lit === rows.get(n)!.total).length;
  const rope = part.map((_, i) => {
    const y = i * STEP + 6;
    if (i === 0) return `M${x(0)} ${y}`;
    const mid = y - STEP / 2;
    return `C${x(i - 1)} ${mid} ${x(i)} ${mid} ${x(i)} ${y}`;
  });

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span>
          <span className="display small">
            {surahName.get(part[0])} sampai {surahName.get(part.at(-1)!)}
          </span>
          <span className="small muted" style={{ display: "block" }}>
            {full} dari {part.length} lentera udah penuh
          </span>
        </span>
        <ChevronDown size={22} aria-hidden="true" />
      </summary>
      <div className="path" style={{ marginTop: "1.5rem" }}>
        <svg viewBox={`0 0 100 ${part.length * STEP}`} preserveAspectRatio="none" aria-hidden="true">
          <path
            d={rope.join("")}
            fill="none"
            stroke="var(--felt)"
            strokeWidth="3"
            strokeDasharray="7 7"
            opacity="0.55"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ol className="cascade">
          {part.map((n, i) => {
            const s = rows.get(n)!;
            const left = x(i) > 50;
            const side = `calc(${left ? 100 - x(i) : x(i)}% + 44px)`;
            return (
              <li key={n} className="stop">
                <button
                  type="button"
                  style={{ left: `${x(i)}%` }}
                  aria-label={`${s.name}, ${s.lit} dari ${s.total} soal udah nyala${known.includes(n) ? ", udah hafal" : ""}${n === now ? ", kamu di sini" : ""}`}
                  onClick={() => {
                    feel.tap();
                    onPick(n);
                  }}
                >
                  <Lantern fill={s.lit / s.total} strong={s.strong === s.total} size={62} sway={n === now} />
                </button>
                <div
                  className="stop-label tag"
                  aria-hidden="true"
                  style={left ? { right: side, textAlign: "right" } : { left: side }}
                >
                  <p className="display nowrap small">{s.name}</p>
                  <p className="small muted nowrap">
                    {s.lit}/{s.total}
                    {known.includes(n) ? " · hafal" : ""}
                  </p>
                  {n === now ? <span className="here">Kamu di sini</span> : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </details>
  );
}

function SurahSheet({
  row,
  known,
  replaces,
  onKnown,
  onPlay,
  onClose,
}: {
  row: Row;
  known: boolean;
  replaces: boolean;
  onKnown: (on: boolean) => void;
  onPlay: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // showModal gives the focus trap, Escape and the inert background for free.
    ref.current?.showModal();
  }, []);
  const size = Math.min(5, questions.filter((q) => q.surah === row.n && q.type !== "surah").length);

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="surah-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className="stack">
        <div className="row">
          <Lantern fill={row.lit / row.total} strong={row.strong === row.total} size={64} />
          <div>
            <h2 id="surah-title">{row.name}</h2>
            <p className="muted">
              {row.lit} dari {row.total} soal udah nyala
            </p>
          </div>
        </div>
        <button type="button" className="btn" onClick={onPlay}>
          Main {size} soal
        </button>
        {replaces ? <p className="small muted">Ronde yang belum kelar bakal ditutup. Poinnya tetap ada.</p> : null}
        <button type="button" className="quiet full" aria-pressed={known} onClick={() => onKnown(!known)}>
          {known ? "Batal, belum hafal" : "Tandai udah hafal"}
        </button>
        <button type="button" className="quiet full" onClick={() => ref.current?.close()}>
          Tutup
        </button>
      </div>
    </dialog>
  );
}
