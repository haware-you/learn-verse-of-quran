import { Check, Flame, Lightbulb, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { lengthOf, questionById, reference, surahName, verse, type Question, wordOf } from "../lib/content.ts";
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
  type Round,
  type Step,
} from "../lib/game.ts";
import { HINTS_PER_ROUND } from "../lib/rules.ts";
import { feel } from "../lib/feel.ts";
import { sparks } from "../lib/motion.ts";
import { localDay } from "../lib/storage.ts";
import { Guide, GuideSays } from "./Guide.tsx";

type Shown = { round: Round; item: Item; question: Question; step: Step };

const TITLES = { surah: "Ini surah apa?", next: "Ayat berikutnya yang mana?", order: "Susun ayatnya", mean: "Apa arti kata ini?" };

function shownFrom(round: Round | null): Shown | null {
  const step = round && currentStep(round);
  if (!round || !step) return null;
  const item = round.items[step.item];
  return {
    round,
    // A retry is a fresh attempt: hints from the first one do not carry over.
    item: step.attempt === 1 ? item : { ...item, hinted: [] },
    question: questionById.get(item.id)!,
    step,
  };
}

export function RoundScreen({
  state,
  onState,
  onExit,
  onResult,
}: {
  state: GameState;
  onState: (s: GameState) => void;
  onExit: () => void;
  onResult: (r: Result) => void;
}) {
  // While feedback is up the state has already moved on, so the answered question is kept.
  const [done, setDone] = useState<{ shown: Shown; choice: number[]; outcome: Outcome } | null>(null);
  const [placed, setPlaced] = useState<number[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  const shown = done?.shown ?? shownFrom(state.open);

  useEffect(() => {
    if (!done) return;
    nextButton.current?.focus({ preventScroll: true });
    const { correct, combo } = done.outcome;
    if (!correct) return;
    const count = combo >= 10 ? 18 : combo >= 5 ? 14 : 9;
    // Next to a verse the light stays inside the answer panel.
    const tile = document.querySelector(".tile[data-moves='true'][data-state='right']");
    if (tile) sparks(tile, count, 150, "down", 90);
    else sparks(document.querySelector(".actions .guide"), count, 46, "around", 260);
  }, [done]);

  if (!shown) return null;
  const { round, item, question, step } = shown;
  // Hinted words sit first and stay put, whatever was picked before the hint.
  const order = [...item.hinted, ...placed.filter((i) => !item.hinted.includes(i))];

  function submit(choice: number[]) {
    if (done || !shown) return;
    const outcome = answer(state, choice, localDay());
    if (outcome.correct) feel.right();
    else feel.wrong();
    setDone({ shown, choice, outcome });
    onState(outcome.state);
  }

  function next() {
    if (!done) return;
    if (done.outcome.result) {
      feel.win();
      return onResult(done.outcome.result);
    }
    setDone(null);
    setPlaced([]);
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }

  const outcome = done?.outcome ?? null;
  const key = `${step.item}-${step.attempt}`;
  const answerKey = question.type === "next" ? correctOption(question) : question.key;
  const total = step.total + (outcome && !outcome.correct && step.attempt === 1 ? 1 : 0);
  const marks = [...round.answers.map((a) => a.correct), ...(outcome ? [outcome.correct] : [])];

  return (
    <div className="screen round with-bar stack">
      <div className="row">
        <button type="button" className="quiet" style={{ padding: "0 0.75rem" }} aria-label="Keluar. Sesi ini tersimpan." onClick={onExit}>
          <X size={22} aria-hidden="true" />
        </button>
        <div className="grow">
          <p className="sr-only">
            Soal {step.position} dari {step.total}
          </p>
          <ol className="pips" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <li key={i} data-s={i < marks.length ? (marks[i] ? "ok" : "no") : i === marks.length ? "now" : undefined} data-new={!!outcome && i === marks.length - 1} />
            ))}
          </ol>
        </div>
        {step.attempt === 1 ? (
          <button
            type="button"
            className="quiet"
            style={{ padding: "0 0.75rem" }}
            aria-label={`Petunjuk, sisa ${HINTS_PER_ROUND - round.hints}`}
            disabled={!!outcome || !canHint(round)}
            onClick={() => onState(hint(state, Math.random))}
          >
            <Lightbulb key={round.hints} className={round.hints ? "flash" : undefined} size={22} aria-hidden="true" />
            {HINTS_PER_ROUND - round.hints}
          </button>
        ) : null}
      </div>

      <div>
        {step.attempt === 2 ? (
          <div style={{ marginBottom: "0.75rem" }}>
            <GuideSays pose="think" size={64}>
              Yang ini tadi belum pas. Coba lagi, yuk.
            </GuideSays>
          </div>
        ) : null}
        <h1 ref={heading} tabIndex={-1}>
          {TITLES[question.type]}
        </h1>
      </div>

      {question.type === "order" ? (
        <OrderQuestion key={key} item={item} question={question} order={done?.choice ?? order} answered={!!done} onPlace={setPlaced} />
      ) : (
        <ChoiceQuestion key={key} item={item} question={question} choice={done?.choice[0] ?? null} onSubmit={submit} />
      )}

      {outcome && (outcome.combo === 3 || (outcome.combo > 0 && outcome.combo % 5 === 0)) ? <div className="heat" aria-hidden="true" /> : null}

      {outcome ? (
        <div className="actions" data-tone={outcome.correct ? "ok" : "no"}>
          <div className="stack" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
            <div role="status">
              <div className="row wrap" style={{ gap: "0.5rem" }}>
                <Guide pose={outcome.correct ? "happy" : "surprised"} size={60} />
                <h2>{outcome.correct ? "Betul!" : "Belum pas"}</h2>
                {outcome.points > 0 ? <span className="chip pop">+{outcome.points} poin</span> : null}
                {outcome.combo >= 2 ? (
                  <span className="chip pop flame" data-hot={outcome.combo >= 5} style={{ animationDelay: "120ms" }}>
                    <Flame size={16} aria-hidden="true" />
                    Kombo {outcome.combo}
                  </span>
                ) : null}
              </div>
              {question.type === "mean" ? (
                <p className="row wrap" style={{ gap: "0.5rem 0.75rem" }}>
                  <span className="arabic-sm" lang="ar">
                    {wordOf(question)}
                  </span>
                  <strong>{question.word!.meaning}</strong>
                </p>
              ) : !outcome.correct && question.type !== "surah" ? (
                <p className="arabic-sm" lang="ar" data-length={lengthOf(answerKey)}>
                  {verse(answerKey).ar}
                </p>
              ) : null}
              <p className="strong">{reference(answerKey)}</p>
              {question.type === "order" ? null : <p className="small">{verse(answerKey).id}</p>}
            </div>
            <button ref={nextButton} type="button" className="btn" onClick={next}>
              {outcome.result ? "Lihat hasilnya" : "Lanjut"}
            </button>
          </div>
        </div>
      ) : question.type === "order" ? (
        <div className="actions" data-tone="plain">
          <div>
            <button type="button" className="btn" disabled={order.length < item.options.length} onClick={() => submit(order)}>
              Cek
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ChoiceQuestion({
  item,
  question,
  choice,
  onSubmit,
}: {
  item: Item;
  question: Question;
  choice: number | null;
  onSubmit: (choice: number[]) => void;
}) {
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

  const optionLength = question.type === "next" ? lengthOf(...item.options) : undefined;

  return (
    <>
      <div className="sheet">
        <p className="arabic" lang="ar" data-length={lengthOf(question.key)}>
          {question.type === "mean"
            ? verse(question.key).words.map((w, i) => (
                <Fragment key={i}>
                  {i ? " " : ""}
                  {i === question.word!.at ? <mark>{w}</mark> : w}
                </Fragment>
              ))
            : verse(question.key).ar}
        </p>
      </div>
      <ol className="stack options cascade" style={{ "--gap": "0.625rem" } as React.CSSProperties}>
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
                // Only a surah name or a meaning may move. A verse in an option stays still and its frame glows.
                data-moves={question.type !== "next"}
                aria-disabled={removed || answered}
                onClick={() => !removed && !answered && onSubmit([i])}
              >
                <span className="key" aria-hidden="true">
                  {state === "right" ? <Check size={16} /> : state === "wrong" ? <X size={16} /> : i + 1}
                </span>
                <span className="grow">
                  {question.type === "next" ? (
                    <span className="arabic-sm" lang="ar" data-length={optionLength} style={{ display: "block" }}>
                      {verse(o).ar}
                    </span>
                  ) : (
                    question.type === "mean" ? o : surahName.get(Number(o))
                  )}
                  {answered && question.type === "next" ? (
                    <span className="small" style={{ display: "block" }}>
                      {reference(o)}
                    </span>
                  ) : null}
                </span>
                {state === "right" ? <span className="small strong">Benar</span> : null}
                {state === "wrong" ? <span className="small strong">Pilihanmu</span> : null}
                {state === "removed" ? <span className="small">Bukan yang ini</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function OrderQuestion({
  item,
  question,
  order,
  answered,
  onPlace,
}: {
  item: Item;
  question: Question;
  order: number[];
  answered: boolean;
  onPlace: (order: number[]) => void;
}) {
  const target = verse(question.key).words;
  return (
    <>
      <div>
        <p className="strong sunny">{reference(question.key)}</p>
        <p>{verse(question.key).id}</p>
      </div>

      <ol className="words line sheet" aria-label="Susunanmu, dari kanan ke kiri">
        {order.length === 0 ? (
          <li className="muted" style={{ direction: "ltr", margin: "auto" }}>
            Ketuk kata pertamanya
          </li>
        ) : null}
        {order.map((i, at) => {
          const locked = item.hinted.includes(i);
          const state = answered ? (item.options[i] === target[at] ? "right" : "wrong") : locked ? "locked" : undefined;
          return (
            <li key={i}>
              <button
                type="button"
                className="word"
                lang="ar"
                data-state={state}
                aria-disabled={locked || answered}
                onClick={() => !locked && !answered && onPlace(order.filter((x) => x !== i))}
              >
                {item.options[i]}
                {state === "wrong" ? <span className="sr-only"> (salah tempat)</span> : null}
              </button>
            </li>
          );
        })}
      </ol>

      {answered ? null : (
        <ul className="words middle cascade" aria-label="Kata yang tersedia">
          {item.options.map((word, i) => (
            <li key={i}>
              {/* Keeps its space when used, so the other words do not move under the thumb. */}
              <button
                type="button"
                className="word"
                lang="ar"
                disabled={order.includes(i)}
                data-state={order.includes(i) ? "used" : undefined}
                onClick={() => {
                  feel.tap();
                  onPlace([...order, i]);
                }}
              >
                {word}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
