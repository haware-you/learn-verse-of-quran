import { Check, Flame, Lightbulb, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { questionById, reference, surahName, verse, type Mode, type Question } from "../lib/content.ts";
import {
  answer,
  canHint,
  correctOption,
  currentStep,
  hint,
  type GameState,
  type Item,
  type Outcome,
  type Result,
  type Step,
} from "../lib/game.ts";
import { HINTS_PER_ROUND } from "../lib/rules.ts";
import { localDay } from "../lib/storage.ts";

type Shown = { item: Item; question: Question; step: Step; hintsLeft: number; canHint: boolean };

const TITLES = { surah: "Surah apa ini?", next: "Apa ayat berikutnya?", order: "Susun ayat ini" };

function shownFrom(state: GameState, mode: Mode): Shown | null {
  const round = state.open[mode];
  const step = round && currentStep(round);
  if (!round || !step) return null;
  const item = round.items[step.item];
  return {
    // A retry is a fresh attempt: hints from the first one do not carry over.
    item: step.attempt === 1 ? item : { ...item, hinted: [] },
    question: questionById.get(item.id)!,
    step,
    hintsLeft: HINTS_PER_ROUND - round.hints,
    canHint: canHint(round),
  };
}

export function RoundScreen({
  mode,
  state,
  onState,
  onExit,
  onResult,
}: {
  mode: Mode;
  state: GameState;
  onState: (s: GameState) => void;
  onExit: () => void;
  onResult: (r: Result) => void;
}) {
  // While feedback is up the state has already moved on, so the answered question is kept.
  const [done, setDone] = useState<{ shown: Shown; choice: number[]; outcome: Outcome } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  const shown = done?.shown ?? shownFrom(state, mode);

  useEffect(() => {
    if (done) {
      nextButton.current?.focus({ preventScroll: true });
      nextButton.current?.scrollIntoView({ block: "nearest" });
    }
  }, [done]);

  if (!shown) return null;
  const { item, question, step } = shown;

  function submit(choice: number[]) {
    if (done || !shown) return;
    const outcome = answer(state, mode, choice, localDay());
    setDone({ shown, choice, outcome });
    onState(outcome.state);
  }

  function next() {
    if (!done) return;
    if (done.outcome.result) return onResult(done.outcome.result);
    setDone(null);
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }

  const outcome = done?.outcome ?? null;
  const key = `${step.item}-${step.attempt}`;
  // What to show after answering: the verse asked about, or the one that follows it.
  const shownKey = question.type === "next" ? correctOption(question) : question.key;

  return (
    <div className="stack">
      <div className="row">
        <button type="button" className="quiet" aria-label="Keluar. Putaran ini tersimpan." onClick={onExit}>
          <X size={20} aria-hidden="true" />
        </button>
        <div className="bar grow" aria-hidden="true">
          <span style={{ width: `${(100 * (step.position - (done ? 0 : 1))) / step.total}%` }} />
        </div>
        <p className="small nowrap">
          {step.position} dari {step.total}
        </p>
      </div>

      <div className="row between end">
        <div>
          {step.attempt === 2 ? <p className="small muted">Coba sekali lagi</p> : null}
          <h1 ref={heading} tabIndex={-1}>
            {TITLES[question.type]}
          </h1>
        </div>
        <p className="nowrap strong">{state.points} poin</p>
      </div>

      {question.type === "order" ? (
        <OrderQuestion key={key} item={item} question={question} choice={done?.choice ?? null} onSubmit={submit} />
      ) : (
        <ChoiceQuestion key={key} item={item} question={question} choice={done?.choice[0] ?? null} onSubmit={submit} />
      )}

      <div role="status">
        {outcome ? (
          <div className="verdict stack" data-ok={outcome.correct} style={{ "--gap": "0.5rem" } as React.CSSProperties}>
            <div className="row wrap" style={{ gap: "0.5rem" }}>
              <p className="title">{outcome.correct ? "Benar" : "Belum tepat"}</p>
              {outcome.points > 0 ? <span className="chip pop">+{outcome.points} poin</span> : null}
              {outcome.combo >= 2 ? (
                <span className="chip pop" style={{ animationDelay: "120ms" }}>
                  <Flame size={16} aria-hidden="true" />
                  Kombo {outcome.combo}
                </span>
              ) : null}
            </div>
            {question.type === "order" && !outcome.correct ? (
              <p className="arabic-sm" lang="ar">
                {verse(question.key).ar}
              </p>
            ) : null}
            <p className="strong">{reference(shownKey)}</p>
            {question.type === "order" ? null : <p className="small">{verse(shownKey).id}</p>}
          </div>
        ) : null}
      </div>

      {outcome ? (
        <button ref={nextButton} type="button" className="btn" onClick={next}>
          {outcome.result ? "Lihat hasil" : "Lanjut"}
        </button>
      ) : step.attempt === 1 ? (
        <button
          type="button"
          className="quiet"
          disabled={!shown.canHint}
          onClick={() => onState(hint(state, mode, Math.random))}
        >
          <Lightbulb size={20} aria-hidden="true" />
          Petunjuk ({shown.hintsLeft})
        </button>
      ) : null}
    </div>
  );
}

type QuestionProps<Choice> = {
  item: Item;
  question: Question;
  /** Set once answered. */
  choice: Choice | null;
  onSubmit: (choice: number[]) => void;
};

function ChoiceQuestion({ item, question, choice, onSubmit }: QuestionProps<number>) {
  const answered = choice !== null;
  const right = item.options.indexOf(correctOption(question));

  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < item.options.length && !item.hinted.includes(i)) onSubmit([i]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <div className="field">
        <p className="arabic" lang="ar">
          {verse(question.key).ar}
        </p>
      </div>
      <ol className="stack" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
        {item.options.map((o, i) => {
          const removed = item.hinted.includes(i);
          const state = removed
            ? "removed"
            : !answered
              ? undefined
              : i === right
                ? "right"
                : i === choice
                  ? "wrong"
                  : "idle";
          return (
            <li key={i}>
              <button
                type="button"
                className="tile"
                data-state={state}
                aria-disabled={removed || answered}
                onClick={() => !removed && !answered && onSubmit([i])}
              >
                <span className="key" aria-hidden="true">
                  {state === "right" ? <Check size={16} /> : state === "wrong" ? <X size={16} /> : i + 1}
                </span>
                <span className="grow">
                  {question.type === "next" ? (
                    <span className="arabic-sm" lang="ar" style={{ display: "block" }}>
                      {verse(o).ar}
                    </span>
                  ) : (
                    surahName.get(Number(o))
                  )}
                  {answered && question.type === "next" ? (
                    <span className="small" style={{ display: "block" }}>
                      {reference(o)}
                    </span>
                  ) : null}
                </span>
                {state === "right" ? <span className="small strong">Benar</span> : null}
                {state === "wrong" ? <span className="small strong">Pilihanmu</span> : null}
                {state === "removed" ? <span className="small">Bukan ini</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function OrderQuestion({ item, question, choice, onSubmit }: QuestionProps<number[]>) {
  const [picked, setPicked] = useState<number[]>([]);
  const target = verse(question.key).words;
  // Hinted words sit first and stay put. Picking one that a hint then places moves it there.
  const placed = choice ?? [...item.hinted, ...picked.filter((i) => !item.hinted.includes(i))];
  const complete = placed.length === item.options.length;

  return (
    <>
      <div className="panel">
        <p className="strong">{reference(question.key)}</p>
        <p>{verse(question.key).id}</p>
      </div>

      <ol className="words line" aria-label="Susunanmu, dari kanan ke kiri">
        {placed.length === 0 ? (
          <li className="muted small" style={{ direction: "ltr", alignSelf: "center", margin: "auto" }}>
            Ketuk kata pertama
          </li>
        ) : null}
        {placed.map((i, at) => {
          const locked = item.hinted.includes(i);
          const state = choice ? (item.options[i] === target[at] ? "right" : "wrong") : locked ? "locked" : undefined;
          return (
            <li key={i}>
              <button
                type="button"
                className="word"
                lang="ar"
                data-state={state}
                aria-disabled={locked || !!choice}
                onClick={() => !locked && !choice && setPicked(picked.filter((x) => x !== i))}
              >
                {item.options[i]}
                {state === "wrong" ? <span className="sr-only"> (salah tempat)</span> : null}
              </button>
            </li>
          );
        })}
      </ol>

      {choice ? null : (
        <>
          <ul className="words" aria-label="Kata yang tersedia">
            {item.options.map((word, i) => (
              <li key={i}>
                {/* Keeps its space when used, so the other words do not move under the thumb. */}
                <button
                  type="button"
                  className="word"
                  lang="ar"
                  disabled={placed.includes(i)}
                  data-state={placed.includes(i) ? "used" : undefined}
                  onClick={() => setPicked((p) => (p.includes(i) ? p : [...p, i]))}
                >
                  {word}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn" disabled={!complete} onClick={() => onSubmit(placed)}>
            Periksa
          </button>
        </>
      )}
    </>
  );
}
