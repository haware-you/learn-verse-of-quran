"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Dices, Loader2, ArrowRight, RotateCcw } from "lucide-react";
import type { DailyCandidate } from "@/lib/daily";
import { ThemeBadge, themeVar } from "./theme-visual";
import { startDailySession } from "@/app/actions";

/**
 * The spin is theatre over a decision the server already made.
 *
 * Nothing here picks anything: `reel` arrives with the winner as its last element, and the
 * animation just walks to it. That is why re-spinning cannot reroll the day — there is no
 * randomness on this side to reroll.
 */

type Props = {
  reel: DailyCandidate[];
  pick: DailyCandidate;
  date: string;
  isReview: boolean;
  previousThemeId: string | null;
  timesSeen: number;
  /** Set when today's session already exists — the spin is skipped and we link to it. */
  existingSessionId: string | null;
  existingStatus: string | null;
};

/** Slows from fast flicker to a stop, so it reads as a wheel losing momentum. */
function stepDelay(i: number, total: number) {
  const t = i / total;
  return 55 + Math.pow(t, 3) * 420;
}

export function DailyRoulette(props: Props) {
  const { reel, pick, isReview, previousThemeId, timesSeen, existingSessionId, existingStatus } =
    props;
  const router = useRouter();

  const alreadyStarted = existingSessionId !== null;
  const [phase, setPhase] = useState<"idle" | "spinning" | "settled">(
    alreadyStarted ? "settled" : "idle",
  );
  const [index, setIndex] = useState(reel.length - 1);
  const [starting, setStarting] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const spin = () => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setIndex(reel.length - 1);
      setPhase("settled");
      return;
    }

    setPhase("spinning");
    let elapsed = 0;
    timers.current.forEach(clearTimeout);
    timers.current = [];

    for (let i = 0; i < reel.length; i++) {
      elapsed += stepDelay(i, reel.length);
      timers.current.push(
        setTimeout(() => {
          setIndex(i);
          if (i === reel.length - 1) setPhase("settled");
        }, elapsed),
      );
    }
  };

  const current = phase === "idle" ? null : reel[index];
  const settled = phase === "settled";
  const shown = settled ? pick : current;
  const tc = themeVar(shown?.themeId ?? pick.themeId);

  const ref = (c: DailyCandidate) =>
    `${c.surahName} ${c.surah}:${c.ayahStart}${c.ayahEnd !== c.ayahStart ? `–${c.ayahEnd}` : ""}`;

  return (
    <div
      className="themed rounded-2xl border p-6 sm:p-8"
      style={{
        borderColor: "var(--border)",
        background: "var(--bg-raised)",
        boxShadow: `inset 4px 0 0 0 ${tc}`,
        ["--theme-color" as string]: tc,
      }}
    >
      {/* The window ------------------------------------------------------- */}
      <div
        className="flex min-h-[168px] flex-col items-center justify-center gap-3 rounded-xl px-4 py-6 text-center"
        style={{ background: "var(--bg-sunken)" }}
        aria-live="polite"
        aria-atomic="true"
      >
        {phase === "idle" && (
          <>
            <Dices className="h-8 w-8" style={{ color: "var(--fg-subtle)" }} aria-hidden="true" />
            <p className="text-sm" style={{ color: "var(--fg-muted)" }}>
              Spin for today&apos;s passage.
            </p>
            <p className="max-w-sm text-xs" style={{ color: "var(--fg-subtle)" }}>
              One passage per day, already chosen. Spinning again lands on the same one.
            </p>
          </>
        )}

        {shown && (
          <>
            <ThemeBadge
              id={shown.themeId}
              name={shown.themeName}
              icon={shown.themeIcon}
              size="sm"
            />
            {shown.surahNameAr && (
              <p
                lang="ar"
                className={`calligraphy text-5xl leading-tight transition-opacity sm:text-6xl ${
                  settled ? "opacity-100" : "opacity-60"
                }`}
                style={{ color: tc }}
              >
                {shown.surahNameAr}
              </p>
            )}
            <p
              className={`text-sm font-medium tracking-tight tabular-nums transition-opacity ${
                settled ? "opacity-100" : "opacity-70"
              }`}
              style={{ color: "var(--fg-muted)" }}
            >
              {ref(shown)}
            </p>
            {settled ? (
              shown.note && (
                <p className="max-w-md text-sm" style={{ color: "var(--fg-muted)" }}>
                  {shown.note}
                </p>
              )
            ) : (
              <p className="text-xs" style={{ color: "var(--fg-subtle)" }}>
                Choosing…
              </p>
            )}
          </>
        )}
      </div>

      {settled && isReview && (
        <p
          className="mt-4 rounded-lg border px-3 py-2 text-xs"
          style={{ borderColor: "var(--border-strong)", color: "var(--fg-muted)" }}
        >
          You have seen this passage {timesSeen === 1 ? "once" : `${timesSeen} times`} before
          {previousThemeId && previousThemeId !== pick.themeId ? (
            <>
              {" "}
              — last under <strong>{previousThemeId}</strong>. Same passage, different lens.
            </>
          ) : (
            "."
          )}
        </p>
      )}

      {/* Actions ---------------------------------------------------------- */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {phase === "idle" && (
          <button
            onClick={spin}
            className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold text-white"
            style={{ background: tc }}
          >
            <Dices className="h-4 w-4" aria-hidden="true" />
            Spin for today
          </button>
        )}

        {phase === "spinning" && (
          <button
            disabled
            className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold text-white opacity-60"
            style={{ background: tc }}
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Spinning…
          </button>
        )}

        {settled &&
          (alreadyStarted ? (
            <Link
              href={`/study/${existingSessionId}`}
              className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold text-white"
              style={{ background: tc }}
            >
              {existingStatus === "completed" ? "Review today's session" : "Continue where you left off"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <button
              onClick={() => {
                setStarting(true);
                // A server action inside a transition would keep this button interactive
                // while the redirect resolves; the session must only ever be created once.
                startDailySession().catch(() => {
                  setStarting(false);
                  router.refresh();
                });
              }}
              disabled={starting}
              className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              style={{ background: tc }}
            >
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
              Study this passage
            </button>
          ))}

        {settled && !alreadyStarted && (
          <button
            onClick={() => {
              setIndex(reel.length - 1);
              setPhase("idle");
            }}
            className="inline-flex items-center gap-1.5 text-xs underline"
            style={{ color: "var(--fg-subtle)" }}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Spin again (same passage — it is already decided)
          </button>
        )}
      </div>
    </div>
  );
}
