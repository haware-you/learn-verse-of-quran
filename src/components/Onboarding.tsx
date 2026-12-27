import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { surahName, verse } from "../lib/content.ts";
import { feel } from "../lib/feel.ts";
import { DEFAULT_GOAL } from "../lib/rules.ts";
import { Guide, GuideSays } from "./Guide.tsx";
import { GoalPicker, KnownPicker } from "./Setup.tsx";

export type Setup = { known: number[]; goal: number };

/** One easy question, not scored. Its answer is in the verse, so nobody starts with a miss. */
const PRACTICE = { key: "114:1", options: [112, 114, 113], right: 114 };

/**
 * Asks two things, then lets the player play. Each answer changes the game: what is
 * memorised decides where questions come from, and the goal sets the day.
 */
export function Onboarding({ onDone }: { onDone: (setup: Setup, play: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [known, setKnown] = useState<number[] | null>(null);
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  const [choice, setChoice] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (step > 0) heading.current?.focus({ preventScroll: true });
  }, [step]);

  const setup = { known: known ?? [], goal };
  const correct = choice === PRACTICE.right;
  const title = ["Udah hafal surah apa aja?", "Mau main berapa ronde sehari?", "Coba satu soal dulu"][step];
  const about = [
    "Nanti soalnya dari sini, plus satu surah berikutnya. Bisa diganti kapan aja.",
    "Satu ronde isinya 5 soal, nggak pakai timer.",
    "Cuma pemanasan, belum dihitung.",
  ][step];

  return (
    <div className="screen with-bar stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <div className="row between">
        <p className="small soft">Langkah {step + 1} dari 3</p>
        <button type="button" className="quiet" onClick={() => onDone(setup, false)}>
          Lewati
        </button>
      </div>
      {step === 0 ? (
        <GuideSays pose="explain" size={104}>
          <span className="display" style={{ display: "block", fontSize: "1rem" }}>
            Halo! Ini Main Ayat.
          </span>
          Yuk, nyalain 48 lentera Juz 29 dan 30.
        </GuideSays>
      ) : null}
      {step === 1 ? (
        <GuideSays pose={goal === 1 ? "calm" : goal === 5 ? "focus" : "think"}>Pilih yang kira-kira kuat kamu jalanin tiap hari.</GuideSays>
      ) : null}
      <div>
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p className="soft" style={{ marginTop: "0.25rem" }}>
          {about}
        </p>
      </div>

      {step === 0 ? <KnownPicker known={known} onKnown={setKnown} /> : null}
      {step === 1 ? <GoalPicker goal={goal} onGoal={setGoal} /> : null}
      {step === 2 ? (
        <>
          <h2>Ini surah apa?</h2>
          <div className="sheet">
            <p className="arabic" lang="ar">
              {verse(PRACTICE.key).ar}
            </p>
          </div>
          <ol className="stack" style={{ "--gap": "0.625rem" } as React.CSSProperties}>
            {PRACTICE.options.map((n, i) => {
              const state = choice === null ? undefined : n === PRACTICE.right ? "right" : n === choice ? "wrong" : "idle";
              return (
                <li key={n}>
                  <button
                    type="button"
                    className="tile"
                    data-state={state}
                    data-moves
                    aria-disabled={choice !== null}
                    onClick={() => {
                      if (choice !== null) return;
                      if (n === PRACTICE.right) feel.right();
                      else feel.wrong();
                      setChoice(n);
                    }}
                  >
                    <span className="key" aria-hidden="true">
                      {state === "right" ? <Check size={16} /> : state === "wrong" ? <X size={16} /> : i + 1}
                    </span>
                    {surahName.get(n)}
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      ) : null}

      {step < 2 ? (
        <div className="actions" data-tone="plain">
          <div>
            <button type="button" className="btn" disabled={step === 0 && known === null} onClick={() => setStep(step + 1)}>
              Lanjut
            </button>
          </div>
        </div>
      ) : choice !== null ? (
        <div className="actions" data-tone={correct ? "ok" : "no"}>
          <div className="stack">
            <div role="status" className="row">
              <Guide pose={correct ? "happy" : "surprised"} />
              <div>
              <h2>{correct ? "Betul!" : "Belum pas"}</h2>
              <p>
                {correct
                  ? "Tiap jawaban benar bikin lentera surahnya makin terang."
                  : "Ini An-Nas ayat 1. Santai, poinmu nggak berkurang. Soal yang salah nanti muncul lagi."}
              </p>
              </div>
            </div>
            <button type="button" className="btn" autoFocus onClick={() => onDone(setup, true)}>
              Mulai ronde pertama
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
