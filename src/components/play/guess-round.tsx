"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, Flame, Lightbulb, X } from "lucide-react";
import { answerGuess, hintGuess } from "@/app/play/actions";
import type { AnswerResult, QuestionView } from "@/lib/play/queries";

/**
 * One round of Tebak. This component never knows the answer before the server returns it;
 * it holds only the question on screen and what came back for it.
 */
export function GuessRound({
  roundId,
  initialQuestion,
  initialPoints,
}: {
  roundId: string;
  initialQuestion: QuestionView;
  initialPoints: number;
}) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion);
  const [points, setPoints] = useState(initialPoints);
  const [choice, setChoice] = useState<number | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [failed, setFailed] = useState<"answer" | "hint" | null>(null);
  const [pending, startTransition] = useTransition();
  // Set synchronously. `pending` only changes on the next render, so a fast double tap
  // would send two answers, and the second reply would wipe out the feedback of the first.
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  const answer = useCallback(
    (index: number) => {
      if (busy.current || result || question.options[index]?.removed !== false) return;
      busy.current = true;
      setChoice(index);
      setFailed(null);
      startTransition(async () => {
        try {
          const res = await answerGuess(
            roundId,
            { itemIndex: question.itemIndex, attempt: question.attempt },
            index,
          );
          // Already answered, in another tab or by a request whose reply got lost.
          if (!res) return router.refresh();
          setResult(res);
          setPoints((p) => p + res.reveal.points);
        } catch {
          setFailed("answer");
        } finally {
          busy.current = false;
        }
      });
    },
    [result, question, roundId, router],
  );

  function hint() {
    if (busy.current || result) return;
    busy.current = true;
    setFailed(null);
    startTransition(async () => {
      try {
        const removed = await hintGuess(roundId, question.itemIndex);
        if (!removed) return router.refresh();
        setChoice(null);
        setQuestion((q) => ({
          ...q,
          hintsLeft: q.hintsLeft - 1,
          options: q.options.map((o, i) => ({ ...o, removed: removed.includes(i) })),
        }));
      } catch {
        setFailed("hint");
      } finally {
        busy.current = false;
      }
    });
  }

  function next() {
    if (!result) return;
    window.scrollTo({ top: 0 });
    if (!result.next) return startTransition(() => router.refresh());
    setQuestion(result.next);
    setResult(null);
    setChoice(null);
    heading.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (result) nextButton.current?.focus();
  }, [result]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) answer(n - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer]);

  const reveal = result?.reveal;
  const hinted = question.options.some((o) => o.removed);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/play"
          aria-label="Keluar. Putaran ini tersimpan."
          className="play-quiet !px-3"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="play-bar flex-1" aria-hidden="true">
          <span
            style={{
              width: `${(100 * (question.position - (reveal ? 0 : 1))) / question.total}%`,
            }}
          />
        </div>
        <p className="whitespace-nowrap text-sm font-medium">
          {question.position} dari {question.total}
        </p>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div>
          {question.attempt > 1 ? <p className="muted text-sm">Coba sekali lagi</p> : null}
          <h1 ref={heading} tabIndex={-1} className="outline-none">
            {question.type === "surah" ? "Surah apa ini?" : "Apa ayat berikutnya?"}
          </h1>
        </div>
        <p className="whitespace-nowrap font-bold">{points} poin</p>
      </div>

      <div className="play-field">
        <p className="arabic" lang="ar">
          {question.arabic}
        </p>
      </div>

      <ol className="space-y-3">
        {question.options.map((o, i) => {
          const state = o.removed
            ? "removed"
            : !reveal
              ? undefined
              : i === reveal.correctIndex
                ? "right"
                : i === choice
                  ? "wrong"
                  : "idle";
          return (
            <li key={`${question.position}-${i}`}>
              <button
                type="button"
                className="play-tile"
                data-state={state}
                aria-disabled={o.removed || pending || !!reveal}
                onClick={() => answer(i)}
              >
                <span className="play-key" aria-hidden="true">
                  {state === "right" ? (
                    <Check className="h-4 w-4" />
                  ) : state === "wrong" ? (
                    <X className="h-4 w-4" />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  {o.arabic ? (
                    <span className="arabic-sm block" lang="ar">
                      {o.label}
                    </span>
                  ) : (
                    o.label
                  )}
                  {reveal?.optionRefs ? (
                    <span className="block text-sm">{reveal.optionRefs[i]}</span>
                  ) : null}
                </span>
                {state === "right" ? <span className="text-sm font-bold">Benar</span> : null}
                {state === "wrong" ? <span className="text-sm font-bold">Pilihanmu</span> : null}
                {state === "removed" ? <span className="text-sm">Bukan ini</span> : null}
              </button>
            </li>
          );
        })}
      </ol>

      <div role="status">
        {reveal ? (
          <div
            className="space-y-3 rounded-2xl p-4"
            style={{
              background: reveal.isCorrect ? "var(--play-ok-soft)" : "var(--play-no-soft)",
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <p
                className="text-xl font-bold"
                style={{ color: reveal.isCorrect ? "var(--play-ok)" : "var(--play-no)" }}
              >
                {reveal.isCorrect ? "Benar" : "Belum tepat"}
              </p>
              {reveal.points > 0 ? (
                <span className="play-chip play-pop">+{reveal.points} poin</span>
              ) : null}
              {reveal.combo >= 2 ? (
                <span className="play-chip play-pop" style={{ animationDelay: "120ms" }}>
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  Kombo {reveal.combo}
                </span>
              ) : null}
            </div>
            <p className="font-medium">{reveal.reference}</p>
            <p className="text-sm">{reveal.translation}</p>
          </div>
        ) : null}
        {failed ? (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
            style={{ background: "var(--play-no-soft)" }}
          >
            <p>
              <strong>{failed === "answer" ? "Belum tersimpan." : "Petunjuk gagal dimuat."}</strong>{" "}
              Periksa koneksi ke server.
            </p>
            <button
              type="button"
              className="play-quiet"
              onClick={() => (failed === "answer" && choice !== null ? answer(choice) : hint())}
            >
              Coba lagi
            </button>
          </div>
        ) : null}
      </div>

      {reveal ? (
        <button
          ref={nextButton}
          type="button"
          className="play-btn"
          // Never `disabled`: it takes focus the moment it appears, and a disabled button
          // cannot. Pressing it twice on the last question only refreshes twice.
          onClick={next}
        >
          {result?.next ? "Lanjut" : "Lihat hasil"}
        </button>
      ) : question.attempt === 1 ? (
        <button
          type="button"
          className="play-quiet"
          onClick={hint}
          disabled={hinted || question.hintsLeft === 0}
        >
          <Lightbulb className="h-5 w-5" aria-hidden="true" />
          Petunjuk ({question.hintsLeft})
        </button>
      ) : null}
    </div>
  );
}
