import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { surahName, verse } from "../lib/content.ts";
import { feel } from "../lib/feel.ts";
import { DEFAULT_GOAL } from "../lib/rules.ts";
import { cleanName } from "../lib/storage.ts";
import { Guide, GuideSays } from "./Guide.tsx";
import { BackupProblem, GoogleButton } from "./Backup.tsx";
import type { BackupControls } from "./useBackup.ts";
import { NameField } from "./NameField.tsx";
import { GoalPicker, KnownPicker } from "./Setup.tsx";

export type Setup = { name: string; known: number[]; goal: number };

/** One easy question, not scored. Its answer is in the verse, so nobody starts with a miss. */
const PRACTICE = { key: "114:1", options: [112, 114, 113], right: 114 };

/**
 * Asks what to call the player, then two things that change the game: what is
 * memorised decides where questions come from, and the goal sets the day.
 */
export function Onboarding({ backup, onDone }: { backup: BackupControls; onDone: (setup: Setup, play: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState("");
  const [known, setKnown] = useState<number[] | null>(null);
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  const [choice, setChoice] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (step > 0) heading.current?.focus({ preventScroll: true });
  }, [step]);

  const name = cleanName(typed);
  const setup = { name, known: known ?? [], goal };
  const correct = choice === PRACTICE.right;
  const title = ["Aku panggil kamu siapa?", "Udah hafal surah apa aja?", "Mau main berapa ronde sehari?", "Coba satu soal dulu"][step];
  const about = [
    "Nama panggilan aja, dan boleh dikosongin.",
    "Nanti soalnya dari sini, plus satu surah berikutnya. Bisa diganti kapan aja.",
    "Satu ronde isinya 5 soal, nggak pakai timer.",
    "Cuma pemanasan, belum dihitung.",
  ][step];

  return (
    <div className="screen with-bar stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <div className="row between">
        <p className="small soft">Langkah {step + 1} dari 4</p>
        <button type="button" className="quiet" onClick={() => onDone(setup, false)}>
          Lewati
        </button>
      </div>
      {step === 0 ? (
        <GuideSays pose="explain" size={104}>
          <span className="display" style={{ display: "block", fontSize: "1rem" }}>
            Halo! Ini MurajaahKu.
          </span>
          Aku yang bakal nemenin kamu.
        </GuideSays>
      ) : null}
      {step === 1 ? (
        <GuideSays pose="happy">
          {name ? `Salam kenal, ${name}! ` : "Salam kenal! "}
          Yuk, nyalain 48 lentera Juz 29 dan 30.
        </GuideSays>
      ) : null}
      {step === 2 ? (
        <GuideSays pose={goal === 1 ? "calm" : goal === 5 ? "focus" : "think"}>Pilih yang kira-kira kuat kamu jalanin tiap hari.</GuideSays>
      ) : null}
      <div>
        <h1 ref={heading} tabIndex={-1}>
          {step === 0 ? <label htmlFor="name">{title}</label> : title}
        </h1>
        <p className="soft" style={{ marginTop: "0.25rem" }}>
          {about}
        </p>
      </div>

      {step === 0 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStep(1);
          }}
        >
          <NameField id="name" name={typed} onName={setTyped} />
        </form>
      ) : null}
      {step === 0 && backup.available && backup.status !== "loading" ? (
        <div className="stack" style={{ "--gap": "0.625rem" } as React.CSSProperties}>
          {backup.status === "on" && !backup.busy && !backup.problem ? (
            <p role="status">Belum ada cadangan di akun ini. Mulai dari awal aja, ya. Progresmu nanti kesimpan otomatis.</p>
          ) : (
            <>
              <p className="small soft">Pernah main di HP lain? Ambil lagi progresmu.</p>
              <GoogleButton busy={backup.busy} onClick={() => void (backup.status === "on" ? backup.save() : backup.connect())}>
                Masuk dengan Google
              </GoogleButton>
              <BackupProblem backup={backup} />
            </>
          )}
        </div>
      ) : null}
      {step === 1 ? <KnownPicker known={known} onKnown={setKnown} /> : null}
      {step === 2 ? <GoalPicker goal={goal} onGoal={setGoal} /> : null}
      {step === 3 ? (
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

      {step < 3 ? (
        <div className="actions" data-tone="plain">
          <div>
            <button type="button" className="btn" disabled={step === 1 && known === null} onClick={() => setStep(step + 1)}>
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
              <h2>{correct ? (name ? `Betul, ${name}!` : "Betul!") : "Belum pas"}</h2>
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
